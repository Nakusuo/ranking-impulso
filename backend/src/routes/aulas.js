import { Router } from 'express';
import { query } from '../db.js';
import { HttpError } from '../errors.js';
import { esDireccion, nivelDeAcceso, obtenerAulaPermitida } from '../middleware/auth.js';
import { idParam, idSchema } from '../validacion.js';
import { SQL_PROMEDIOS_EVALUADOS, cargarDatos, rankingDelMes } from '../services/datosAula.js';
import { anioDeConsulta, obtenerPeriodo as leerPeriodo, periodoActual } from '../services/anio.js';
import { elegirTramo, libretaDelAula } from '../services/libreta.js';
import { DIAS_MINIMOS_ASISTENCIA } from '../services/calificacion.js';
import { exigirAnioAbierto } from '../services/anio.js';
import { z } from 'zod';

// Rutas del tutor de aula y de la dirección
const router = Router();

/** Mes indicado en ?periodo=ID; debe ser del mismo año escolar que el aula. */
export async function periodoDelAula(req, aula) {
  const periodo = await leerPeriodo(idSchema.parse(req.query.periodo));
  if (periodo.anioId !== aula.anio_id) throw new HttpError(400, 'Ese mes no pertenece al año escolar del aula');
  return { id: periodo.id, anio: periodo.anio, mes: periodo.mes };
}

// GET /api/aulas?anio=ID → aulas del tutor (la dirección ve todas; la subdirección, las de su nivel)
// con el resumen del mes en curso. Sin ?anio, las del año activo.
router.get('/', async (req, res) => {
  const esDirector = esDireccion(req.usuario);
  const anio = await anioDeConsulta(req);
  if (!anio) return res.json({ anio: null, periodo: null, aulas: [] });
  const periodo = await periodoActual(anio.id);
  const { rows } = await query(
    `WITH prom AS (${SQL_PROMEDIOS_EVALUADOS})
     SELECT a.id, a.nombre, a.nivel, a.grado, u.nombre AS tutor,
            (SELECT count(*)::int FROM matriculas m WHERE m.aula_id = a.id) AS total_estudiantes,
            (SELECT count(*)::int FROM registros_mensuales r JOIN matriculas m ON m.estudiante_id = r.estudiante_id
              WHERE m.aula_id = a.id AND r.periodo_id = $3) AS registrados,
            (SELECT count(*)::int FROM pruebas pr WHERE pr.aula_id = a.id AND pr.periodo_id = $3) AS pruebas_mes,
            count(p.estudiante_id)::int AS evaluados,
            count(p.estudiante_id) FILTER (WHERE p.promedio <= 13)::int AS en_impulso,
            round(avg(p.promedio), 2)::float AS promedio
       FROM aulas a
       LEFT JOIN usuarios u ON u.id = a.tutor_id
       LEFT JOIN prom p ON p.aula_id = a.id AND p.periodo_id = $3
      WHERE a.anio_id = $4 AND (($1::boolean AND ($5::nivel_educativo IS NULL OR a.nivel = $5)) OR a.tutor_id = $2)
      GROUP BY a.id, u.nombre
      ORDER BY a.nivel, a.grado, a.seccion`,
    [esDirector, req.usuario.id, periodo?.id ?? 0, anio.id, nivelDeAcceso(req.usuario)],
  );
  res.json({ anio, periodo, aulas: rows });
});

// GET /api/aulas/:id
router.get('/:id', async (req, res) => {
  res.json(await obtenerAulaPermitida(idParam(req), req.usuario));
});

// GET /api/aulas/:id/estudiantes
router.get('/:id/estudiantes', async (req, res) => {
  const aula = await obtenerAulaPermitida(idParam(req), req.usuario);
  const { rows } = await query(
    `SELECT e.id, e.nombres, e.apellidos, e.codigo, e.dni, m.aula_id AS "aulaId", u.email
       FROM estudiantes e JOIN matriculas m ON m.estudiante_id = e.id LEFT JOIN usuarios u ON u.id = e.usuario_id
      WHERE m.aula_id = $1 ORDER BY e.apellidos, e.nombres`,
    [aula.id],
  );
  res.json(rows);
});

// GET /api/aulas/:id/registros?periodo=ID → hábitos y convivencia del mes por estudiante (o null)
router.get('/:id/registros', async (req, res) => {
  const aula = await obtenerAulaPermitida(idParam(req), req.usuario);
  const periodo = await periodoDelAula(req, aula);
  const base = await cargarDatos(aula.id, [periodo.id]);
  res.json({
    aula,
    periodo,
    diasMinimosAsistencia: DIAS_MINIMOS_ASISTENCIA,
    estudiantes: base.estudiantes.map((e) => ({
      ...e,
      registro: base.registros.get(`${e.id}-${periodo.id}`) ?? null,
      // Si hay asistencia diaria del mes, la asistencia y la puntualidad se calculan solas
      asistenciaDiaria: base.asistencia.get(`${e.id}-${periodo.id}`) ?? null,
      cursosConNota: (base.notas.get(`${e.id}-${periodo.id}`) ?? []).length,
    })),
  });
});

// GET /api/aulas/:id/notas?periodo=ID → promedio de pruebas semanales por estudiante y curso
router.get('/:id/notas', async (req, res) => {
  const aula = await obtenerAulaPermitida(idParam(req), req.usuario);
  const periodo = await periodoDelAula(req, aula);
  const [{ rows: cursos }, base, { rows: pruebas }] = await Promise.all([
    query(
      `SELECT c.id, c.nombre, c.priorizado, u.nombre AS docente
         FROM cursos c
         LEFT JOIN asignaciones asg ON asg.curso_id = c.id AND asg.aula_id = $1
         LEFT JOIN usuarios u ON u.id = asg.docente_id
        WHERE c.nivel = $2 ORDER BY c.priorizado DESC, c.id`,
      [aula.id, aula.nivel],
    ),
    cargarDatos(aula.id, [periodo.id]),
    query(
      'SELECT id, curso_id AS "cursoId", semana, fecha, tema FROM pruebas WHERE aula_id = $1 AND periodo_id = $2 ORDER BY semana',
      [aula.id, periodo.id],
    ),
  ]);
  res.json({
    aula,
    periodo,
    cursos: cursos.map((c) => ({ ...c, pruebas: pruebas.filter((p) => p.cursoId === c.id) })),
    estudiantes: base.estudiantes.map((e) => ({
      ...e,
      notas: Object.fromEntries((base.notas.get(`${e.id}-${periodo.id}`) ?? []).map((n) => [n.cursoId, n])),
    })),
  });
});

// GET /api/aulas/:id/libreta?tramo=N → promedio de cada curso del bimestre con su letra, y la asistencia
router.get('/:id/libreta', async (req, res) => {
  const aula = await obtenerAulaPermitida(idParam(req), req.usuario);
  const { tramo, tramos } = await elegirTramo(aula.anio_id, req.query.tramo);
  const { rows: colegio } = await query('SELECT nombre, codigo_modular AS "codigoModular" FROM colegio WHERE id = 1');
  res.json({
    colegio: colegio[0] ?? null,
    aula: { id: aula.id, nombre: aula.nombre, nivel: aula.nivel, grado: aula.grado, anio: aula.anio },
    tramos: tramos.map(({ numero, mesInicio, mesFin, cerrado, tipo }) => ({ numero, mesInicio, mesFin, cerrado, tipo })),
    tramo: { numero: tramo.numero, mesInicio: tramo.mesInicio, mesFin: tramo.mesFin, cerrado: tramo.cerrado, tipo: tramo.tipo },
    ...(await libretaDelAula(aula, tramo)),
  });
});

// GET /api/aulas/:id/familias → cada estudiante con sus apoderados (para el tutor)
router.get('/:id/familias', async (req, res) => {
  const aula = await obtenerAulaPermitida(idParam(req), req.usuario);
  const { rows } = await query(
    `SELECT e.id, e.nombres, e.apellidos,
            coalesce(json_agg(json_build_object('nombre', u.nombre, 'parentesco', v.parentesco, 'telefono', u.telefono,
                                                'email', u.email, 'activo', u.activo) ORDER BY u.nombre)
                     FILTER (WHERE u.id IS NOT NULL), '[]') AS apoderados
       FROM estudiantes e
       JOIN matriculas m ON m.estudiante_id = e.id
       LEFT JOIN vinculos_familia v ON v.estudiante_id = e.id
       LEFT JOIN usuarios u ON u.id = v.apoderado_id
      WHERE m.aula_id = $1
      GROUP BY e.id ORDER BY e.apellidos, e.nombres`,
    [aula.id],
  );
  res.json(rows);
});

// GET /api/aulas/:id/mensajes → mensajes enviados a las familias del aula, con cuántos los leyeron
router.get('/:id/mensajes', async (req, res) => {
  const aula = await obtenerAulaPermitida(idParam(req), req.usuario);
  const { rows } = await query(
    `SELECT ms.id, ms.asunto, ms.cuerpo, ms.creado_en AS "creadoEn", u.nombre AS autor,
            ms.estudiante_id AS "estudianteId", e.nombres || ' ' || e.apellidos AS para,
            (SELECT count(DISTINCT v.apoderado_id)::int FROM vinculos_familia v JOIN matriculas m ON m.estudiante_id = v.estudiante_id
              WHERE m.aula_id = ms.aula_id AND (ms.estudiante_id IS NULL OR v.estudiante_id = ms.estudiante_id)) AS destinatarios,
            (SELECT count(*)::int FROM mensajes_leidos l WHERE l.mensaje_id = ms.id) AS leidos
       FROM mensajes ms
       LEFT JOIN usuarios u ON u.id = ms.autor_id
       LEFT JOIN estudiantes e ON e.id = ms.estudiante_id
      WHERE ms.aula_id = $1 ORDER BY ms.creado_en DESC LIMIT 100`,
    [aula.id],
  );
  res.json(rows);
});

const mensajeSchema = z.object({
  estudianteId: idSchema.nullable(),
  asunto: z.string().trim().min(3, 'Escribe el asunto').max(120),
  cuerpo: z.string().trim().min(10, 'Escribe el mensaje (mínimo 10 caracteres)').max(2000, 'Máximo 2000 caracteres'),
});

// POST /api/aulas/:id/mensajes → a la familia de un estudiante (estudianteId) o a todas las del aula (null)
router.post('/:id/mensajes', async (req, res) => {
  const aula = await obtenerAulaPermitida(idParam(req), req.usuario);
  exigirAnioAbierto(aula.anio_estado);
  const d = mensajeSchema.parse(req.body);
  if (d.estudianteId) {
    const { rows } = await query('SELECT 1 FROM matriculas WHERE aula_id = $1 AND estudiante_id = $2', [aula.id, d.estudianteId]);
    if (!rows[0]) throw new HttpError(400, 'El estudiante no es de esta aula');
  }
  const { rows } = await query(
    'INSERT INTO mensajes (aula_id, estudiante_id, autor_id, asunto, cuerpo) VALUES ($1, $2, $3, $4, $5) RETURNING id',
    [aula.id, d.estudianteId, req.usuario.id, d.asunto, d.cuerpo],
  );
  req.log.info({ mensajeId: rows[0].id, aulaId: aula.id, paraTodos: !d.estudianteId }, 'Mensaje a familias enviado');
  res.status(201).json({ id: rows[0].id });
});

// GET /api/aulas/:id/observaciones?estado=SIN_LEER|TODAS → lo que los profesores escribieron sobre los estudiantes del aula
router.get('/:id/observaciones', async (req, res) => {
  const aula = await obtenerAulaPermitida(idParam(req), req.usuario);
  const soloSinLeer = req.query.estado === 'SIN_LEER';
  const { rows } = await query(
    `SELECT o.id, o.tipo, o.texto, o.creado_en AS "creadoEn", o.leida_en AS "leidaEn",
            e.id AS "estudianteId", e.nombres || ' ' || e.apellidos AS estudiante,
            u.nombre AS autor, c.id AS "cursoId", c.nombre AS curso
       FROM observaciones o
       JOIN estudiantes e ON e.id = o.estudiante_id
       LEFT JOIN usuarios u ON u.id = o.autor_id
       LEFT JOIN cursos c ON c.id = o.curso_id
      WHERE o.aula_id = $1 AND (NOT $2 OR o.leida_en IS NULL)
      ORDER BY (o.leida_en IS NULL) DESC, o.creado_en DESC LIMIT 200`,
    [aula.id, soloSinLeer],
  );
  res.json({ esTutor: aula.tutor_id === req.usuario.id, observaciones: rows });
});

// GET /api/aulas/:id/ranking?periodo=ID → índice, puesto y zona de cada estudiante
router.get('/:id/ranking', async (req, res) => {
  const aula = await obtenerAulaPermitida(idParam(req), req.usuario);
  const periodo = await periodoDelAula(req, aula);
  const { anterior, resultado, cierre } = await rankingDelMes(aula, periodo);
  res.json({ aula, periodo, periodoAnterior: anterior, cierre, ...resultado });
});

// GET /api/aulas/:id/evolucion → por cada mes: evaluados, promedio del aula y cuántos en Zona Impulso
router.get('/:id/evolucion', async (req, res) => {
  const aula = await obtenerAulaPermitida(idParam(req), req.usuario);
  const { rows } = await query(
    `WITH prom AS (${SQL_PROMEDIOS_EVALUADOS})
     SELECT pe.id, pe.anio, pe.mes,
            count(p.estudiante_id)::int AS evaluados,
            round(avg(p.promedio), 2)::float AS promedio,
            count(p.estudiante_id) FILTER (WHERE p.promedio <= 13)::int AS en_impulso
       FROM periodos pe
       LEFT JOIN prom p ON p.periodo_id = pe.id AND p.aula_id = $1
      WHERE pe.anio_id = $2 AND make_date(pe.anio, pe.mes, 1) <= current_date
      GROUP BY pe.id
      ORDER BY pe.anio, pe.mes`,
    [aula.id, aula.anio_id],
  );
  res.json(rows);
});

export default router;
