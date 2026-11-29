import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { HttpError, noEncontrado } from '../errors.js';
import { obtenerCursoAulaPermitido, veNivel } from '../middleware/auth.js';
import { idParam, idSchema } from '../validacion.js';
import { anioActivo, exigirAnioAbierto, periodoActual, periodosDelAnio } from '../services/anio.js';
import { SQL_PROMEDIO_CURSOS, cargarDatos, periodoAnterior } from '../services/datosAula.js';
import { calificacionLiteral } from '../services/calificacion.js';
import { necesitaRefuerzo } from '../services/seguimiento.js';

// Vista del docente: cada aula donde enseña, la ficha del estudiante en su curso,
// quién necesita reforzamiento y las observaciones para el tutor (HU-26 a HU-29).
const router = Router();

/** Mes de ?periodo=ID dentro del año del aula; sin él, el mes en curso. */
async function periodoDeConsulta(req, anioId) {
  const periodos = await periodosDelAnio(anioId);
  const elegido = req.query.periodo ? periodos.find((p) => p.id === Number(req.query.periodo)) : periodos[0];
  if (!elegido) throw new HttpError(400, 'Ese mes no pertenece al año escolar del aula');
  return { periodos, periodo: { id: elegido.id, anio: elegido.anio, mes: elegido.mes } };
}

const datosCurso = (info, usuario) => ({
  aulaId: info.aula_id,
  aula: info.aula,
  nivel: info.nivel,
  cursoId: info.curso_id,
  curso: info.curso,
  priorizado: info.priorizado,
  docente: info.docente,
  esDocente: info.docente_id === usuario.id,
  esTutor: info.tutor_id === usuario.id,
  anioEstado: info.anio_estado,
});

/**
 * GET /api/mis-cursos/:aulaId/:cursoId/aula?periodo=ID → el curso en esa aula (HU-26 y HU-28):
 * cada estudiante con su promedio del mes, el del mes anterior, sus últimas notas, su asistencia,
 * si necesita reforzamiento y cuántas observaciones tiene. Además, la evolución del curso en el año.
 */
router.get('/mis-cursos/:aulaId/:cursoId/aula', async (req, res) => {
  const info = await obtenerCursoAulaPermitido(idParam(req, 'aulaId'), idParam(req, 'cursoId'), req.usuario);
  const { periodos, periodo } = await periodoDeConsulta(req, info.anio_id);
  const anterior = await periodoAnterior(periodo);
  const ids = anterior ? [periodo.id, anterior.id] : [periodo.id];

  const [{ rows: promedios }, { rows: evolucion }, { rows: ultimas }, { rows: obs }, base] = await Promise.all([
    query(
      `SELECT estudiante_id, periodo_id, nota, pruebas FROM (${SQL_PROMEDIO_CURSOS}) pc
        WHERE pc.aula_id = $1 AND pc.curso_id = $2 AND pc.periodo_id = ANY($3::int[])`,
      [info.aula_id, info.curso_id, ids],
    ),
    query(
      `SELECT pe.id AS "periodoId", pe.anio, pe.mes, count(pc.estudiante_id)::int AS evaluados,
              round(avg(pc.nota)::numeric, 2)::float AS promedio
         FROM periodos pe
         LEFT JOIN (${SQL_PROMEDIO_CURSOS}) pc ON pc.periodo_id = pe.id AND pc.aula_id = $1 AND pc.curso_id = $2
        WHERE pe.anio_id = $3 AND make_date(pe.anio, pe.mes, 1) <= current_date
        GROUP BY pe.id ORDER BY pe.anio, pe.mes`,
      [info.aula_id, info.curso_id, info.anio_id],
    ),
    // Notas de las evaluaciones del mes, de la más antigua a la más reciente
    query(
      `SELECT p.id, p.fecha, p.tema, te.nombre AS tipo,
              coalesce(json_object_agg(np.estudiante_id, np.nota) FILTER (WHERE np.estudiante_id IS NOT NULL), '{}') AS notas
         FROM pruebas p JOIN tipos_evaluacion te ON te.id = p.tipo_id
         LEFT JOIN notas_prueba np ON np.prueba_id = p.id
        WHERE p.aula_id = $1 AND p.curso_id = $2 AND p.periodo_id = $3
        GROUP BY p.id, te.nombre ORDER BY p.fecha, p.id`,
      [info.aula_id, info.curso_id, periodo.id],
    ),
    query('SELECT estudiante_id, count(*)::int AS n FROM observaciones WHERE aula_id = $1 GROUP BY estudiante_id', [info.aula_id]),
    cargarDatos(info.aula_id, [periodo.id]), // hábitos del mes (con la asistencia diaria, si la hay)
  ]);

  const prom = new Map(promedios.map((p) => [`${p.estudiante_id}-${p.periodo_id}`, p]));
  const observaciones = new Map(obs.map((o) => [o.estudiante_id, o.n]));
  const estudiantes = base.estudiantes.map((e) => {
    const actual = prom.get(`${e.id}-${periodo.id}`);
    const previo = anterior ? prom.get(`${e.id}-${anterior.id}`) : null;
    const promedio = actual ? Math.round(actual.nota * 100) / 100 : null;
    const promedioAnterior = previo ? Math.round(previo.nota * 100) / 100 : null;
    const registro = base.registros.get(`${e.id}-${periodo.id}`);
    return {
      ...e,
      promedio,
      promedioAnterior,
      literal: calificacionLiteral(promedio),
      notas: ultimas.map((u) => u.notas[e.id] ?? null),
      asistenciaPct: registro?.asistencia_pct ?? null,
      refuerzo: necesitaRefuerzo({ promedio, anterior: promedioAnterior }),
      observaciones: observaciones.get(e.id) ?? 0,
    };
  });

  const distribucion = { AD: 0, A: 0, B: 0, C: 0 };
  for (const e of estudiantes) if (e.literal) distribucion[e.literal]++;

  res.json({
    info: datosCurso(info, req.usuario),
    periodo,
    periodoAnterior: anterior,
    periodos,
    evaluaciones: ultimas.map(({ notas, ...u }) => u),
    evolucion,
    distribucion,
    estudiantes,
  });
});

/**
 * GET /api/mis-cursos/:aulaId/:cursoId/estudiantes/:estudianteId → ficha del estudiante en el curso (HU-27):
 * su promedio mes a mes junto al del aula, todas sus notas del año, su asistencia y las observaciones.
 */
router.get('/mis-cursos/:aulaId/:cursoId/estudiantes/:estudianteId', async (req, res) => {
  const info = await obtenerCursoAulaPermitido(idParam(req, 'aulaId'), idParam(req, 'cursoId'), req.usuario);
  const estudianteId = idParam(req, 'estudianteId');
  const { rows: est } = await query(
    `SELECT e.id, e.nombres, e.apellidos, e.codigo FROM estudiantes e JOIN matriculas m ON m.estudiante_id = e.id
      WHERE e.id = $1 AND m.aula_id = $2`,
    [estudianteId, info.aula_id],
  );
  if (!est[0]) throw noEncontrado('Estudiante en esta aula');

  const { rows: periodos } = await query(
    `SELECT id, anio, mes FROM periodos WHERE anio_id = $1 AND make_date(anio, mes, 1) <= current_date ORDER BY anio, mes`,
    [info.anio_id],
  );
  const [{ rows: meses }, { rows: evaluaciones }, { rows: observaciones }, base, { rows: tutor }] = await Promise.all([
    query(
      `SELECT pc.periodo_id AS "periodoId",
              round(avg(pc.nota) FILTER (WHERE pc.estudiante_id = $3)::numeric, 2)::float AS promedio,
              round(avg(pc.nota)::numeric, 2)::float AS "promedioAula"
         FROM (${SQL_PROMEDIO_CURSOS}) pc
        WHERE pc.aula_id = $1 AND pc.curso_id = $2
        GROUP BY pc.periodo_id`,
      [info.aula_id, info.curso_id, estudianteId],
    ),
    query(
      `SELECT p.id, p.fecha, p.tema, te.nombre AS tipo, np.nota, p.periodo_id AS "periodoId"
         FROM pruebas p JOIN tipos_evaluacion te ON te.id = p.tipo_id
         LEFT JOIN notas_prueba np ON np.prueba_id = p.id AND np.estudiante_id = $3
        WHERE p.aula_id = $1 AND p.curso_id = $2
        ORDER BY p.fecha DESC, p.id DESC`,
      [info.aula_id, info.curso_id, estudianteId],
    ),
    query(
      `SELECT o.id, o.tipo, o.texto, o.creado_en AS "creadoEn", o.leida_en AS "leidaEn", o.autor_id = $3 AS propia,
              u.nombre AS autor, c.nombre AS curso
         FROM observaciones o LEFT JOIN usuarios u ON u.id = o.autor_id LEFT JOIN cursos c ON c.id = o.curso_id
        WHERE o.estudiante_id = $1 AND o.aula_id = $2 ORDER BY o.creado_en DESC`,
      [estudianteId, info.aula_id, req.usuario.id],
    ),
    cargarDatos(info.aula_id, periodos.map((p) => p.id)),
    query('SELECT u.nombre FROM aulas a JOIN usuarios u ON u.id = a.tutor_id WHERE a.id = $1', [info.aula_id]),
  ]);

  const porMes = new Map(meses.map((m) => [m.periodoId, m]));
  const evolucion = periodos.map((p) => {
    const registro = base.registros.get(`${estudianteId}-${p.id}`);
    const m = porMes.get(p.id);
    return {
      periodoId: p.id,
      anio: p.anio,
      mes: p.mes,
      promedio: m?.promedio ?? null,
      promedioAula: m?.promedioAula ?? null,
      asistenciaPct: registro?.asistencia_pct ?? null,
    };
  });
  const conNota = evolucion.filter((m) => m.promedio != null);
  const ultimo = conNota.at(-1) ?? null;
  const penultimo = conNota.at(-2) ?? null;

  res.json({
    info: datosCurso(info, req.usuario),
    tutor: tutor[0]?.nombre ?? null,
    estudiante: est[0],
    evolucion,
    actual: ultimo && {
      ...ultimo,
      literal: calificacionLiteral(ultimo.promedio),
      refuerzo: necesitaRefuerzo({ promedio: ultimo.promedio, anterior: penultimo?.promedio ?? null }),
    },
    evaluaciones,
    observaciones,
    puedeObservar: info.anio_estado !== 'CERRADO',
  });
});

/**
 * GET /api/reforzamiento → en todos los cursos que dicta el usuario en el año activo,
 * quién necesita reforzamiento según el promedio del mes en curso (HU-28).
 */
router.get('/reforzamiento', async (req, res) => {
  const anio = await anioActivo();
  const periodo = await periodoActual(anio?.id);
  if (!anio || !periodo) return res.json({ periodo: null, cursos: [] });
  const anterior = await periodoAnterior(periodo);
  const { rows } = await query(
    `SELECT asg.aula_id AS "aulaId", a.nombre AS aula, a.nivel, asg.curso_id AS "cursoId", c.nombre AS curso,
            e.id, e.nombres, e.apellidos, pc.periodo_id AS "periodoId", pc.nota
       FROM asignaciones asg
       JOIN aulas a ON a.id = asg.aula_id
       JOIN cursos c ON c.id = asg.curso_id
       JOIN (${SQL_PROMEDIO_CURSOS}) pc ON pc.aula_id = asg.aula_id AND pc.curso_id = asg.curso_id AND pc.periodo_id = ANY($3::int[])
       JOIN estudiantes e ON e.id = pc.estudiante_id
      WHERE asg.docente_id = $1 AND a.anio_id = $2
      ORDER BY a.nivel, a.grado, a.seccion, c.priorizado DESC, c.id, e.apellidos, e.nombres`,
    [req.usuario.id, anio.id, anterior ? [periodo.id, anterior.id] : [periodo.id]],
  );

  const cursos = new Map();
  for (const r of rows) {
    const clave = `${r.aulaId}-${r.cursoId}`;
    if (!cursos.has(clave)) cursos.set(clave, { aulaId: r.aulaId, aula: r.aula, nivel: r.nivel, cursoId: r.cursoId, curso: r.curso, porEstudiante: new Map() });
    const c = cursos.get(clave).porEstudiante;
    if (!c.has(r.id)) c.set(r.id, { id: r.id, nombres: r.nombres, apellidos: r.apellidos, promedio: null, promedioAnterior: null });
    const e = c.get(r.id);
    const nota = Math.round(r.nota * 100) / 100;
    if (r.periodoId === periodo.id) e.promedio = nota;
    else e.promedioAnterior = nota;
  }
  const ORDEN = { ALTO: 0, MEDIO: 1 };
  const lista = [...cursos.values()].map(({ porEstudiante, ...c }) => {
    const estudiantes = [...porEstudiante.values()]
      .map((e) => ({ ...e, refuerzo: necesitaRefuerzo({ promedio: e.promedio, anterior: e.promedioAnterior }) }))
      .filter((e) => e.refuerzo.nivel)
      .sort((a, b) => ORDEN[a.refuerzo.nivel] - ORDEN[b.refuerzo.nivel] || a.promedio - b.promedio);
    return { ...c, evaluados: porEstudiante.size, estudiantes };
  });
  res.json({ periodo, periodoAnterior: anterior, cursos: lista });
});

/* ---------- Observaciones para el tutor (HU-29) ---------- */

const observacionSchema = z.object({
  estudianteId: idSchema,
  aulaId: idSchema,
  cursoId: idSchema.nullable().optional(),
  tipo: z.enum(['ACADEMICA', 'CONDUCTA', 'POSITIVA']),
  texto: z.string().trim().min(10, 'Escribe la observación (mínimo 10 caracteres)').max(600, 'Máximo 600 caracteres'),
});

// POST /api/observaciones → la escribe un profesor del aula (o el tutor, o la dirección del nivel)
router.post('/observaciones', async (req, res) => {
  const d = observacionSchema.parse(req.body);
  const { rows } = await query(
    `SELECT a.id, a.nivel, a.tutor_id, an.estado AS anio_estado,
            EXISTS (SELECT 1 FROM asignaciones asg WHERE asg.aula_id = a.id AND asg.docente_id = $3) AS dicta,
            EXISTS (SELECT 1 FROM asignaciones asg WHERE asg.aula_id = a.id AND asg.docente_id = $3 AND asg.curso_id = $4) AS "dictaCurso",
            EXISTS (SELECT 1 FROM matriculas m WHERE m.aula_id = a.id AND m.estudiante_id = $2) AS matriculado
       FROM aulas a JOIN anios_escolares an ON an.id = a.anio_id WHERE a.id = $1`,
    [d.aulaId, d.estudianteId, req.usuario.id, d.cursoId ?? 0],
  );
  const aula = rows[0];
  if (!aula) throw noEncontrado('Aula');
  if (!aula.matriculado) throw new HttpError(400, 'El estudiante no es de esta aula');
  const esTutor = aula.tutor_id === req.usuario.id;
  if (!aula.dicta && !esTutor && !veNivel(req.usuario, aula.nivel)) {
    throw new HttpError(403, 'Solo los profesores del aula pueden dejar observaciones');
  }
  if (d.cursoId && !aula.dictaCurso && !esTutor && !veNivel(req.usuario, aula.nivel)) {
    throw new HttpError(403, 'Ese curso no lo dictas en esta aula');
  }
  exigirAnioAbierto(aula.anio_estado);
  const { rows: creada } = await query(
    `INSERT INTO observaciones (estudiante_id, aula_id, curso_id, autor_id, tipo, texto)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, creado_en AS "creadoEn"`,
    [d.estudianteId, d.aulaId, d.cursoId ?? null, req.usuario.id, d.tipo, d.texto],
  );
  req.log.info({ observacionId: creada[0].id, aulaId: d.aulaId }, 'Observación para el tutor registrada');
  res.status(201).json(creada[0]);
});

// DELETE /api/observaciones/:id → solo quien la escribió
router.delete('/observaciones/:id', async (req, res) => {
  const { rowCount } = await query('DELETE FROM observaciones WHERE id = $1 AND autor_id = $2', [idParam(req), req.usuario.id]);
  if (!rowCount) throw new HttpError(404, 'La observación no existe o no la escribiste tú');
  res.status(204).end();
});

// PUT /api/observaciones/:id/leida { leida } → el tutor del aula la marca como leída (o la vuelve a dejar sin leer)
router.put('/observaciones/:id/leida', async (req, res) => {
  const { leida } = z.object({ leida: z.boolean() }).parse(req.body);
  const { rows } = await query(
    `UPDATE observaciones o SET leida_en = CASE WHEN $3 THEN now() END, leida_por = CASE WHEN $3 THEN $2::int END
       FROM aulas a WHERE a.id = o.aula_id AND o.id = $1 AND a.tutor_id = $2
     RETURNING o.id, o.leida_en AS "leidaEn"`,
    [idParam(req), req.usuario.id, leida],
  );
  if (!rows[0]) throw new HttpError(404, 'La observación no existe o no es de tu aula');
  res.json(rows[0]);
});

export default router;
