import { Router } from 'express';
import { query, transaccion } from '../db.js';
import { HttpError, noEncontrado } from '../errors.js';
import { obtenerCursoAulaPermitido } from '../middleware/auth.js';
import { correccionSchema, idParam, idSchema, notasCeldaSchema, pruebaCrearSchema, pruebaDatosSchema } from '../validacion.js';
import {
  anioActivo,
  exigirAnioAbierto,
  exigirTramoAbierto,
  nombreTramo,
  periodoActual,
  periodoDeFecha,
  tramoDelPeriodo,
  tramosDelAnio,
} from '../services/anio.js';
import { SQL_ESTUDIANTES_AULA } from '../services/datosAula.js';
import { calificacionLiteral, promedioPorTipos, semanaDelMes } from '../services/calificacion.js';
import { auditarNotas, notasActuales } from '../services/auditoria.js';
import { reemplazoCompleto } from '../services/seguimiento.js';

// Evaluaciones de cada curso (prueba semanal, tarea, exposición, examen...): las registra el profesor del curso.
const router = Router();

const puedeEditar = (info, usuario) =>
  info.anio_estado !== 'CERRADO' && (info.docente_id === usuario.id || usuario.rol === 'DIRECTOR');

// GET /api/mis-cursos → cursos que dicta el usuario en el año activo, con el avance del mes en curso
router.get('/mis-cursos', async (req, res) => {
  const anio = await anioActivo();
  const periodo = await periodoActual(anio?.id);
  const { rows } = await query(
    `SELECT a.id AS "aulaId", a.nombre AS aula, a.nivel, c.id AS "cursoId", c.nombre AS curso, c.priorizado,
            (SELECT count(*)::int FROM matriculas m WHERE m.aula_id = a.id) AS estudiantes,
            (SELECT count(*)::int FROM pruebas p WHERE p.aula_id = a.id AND p.curso_id = c.id AND p.periodo_id = $2) AS "pruebasMes",
            (SELECT round(avg(np.nota), 1)::float FROM notas_prueba np JOIN pruebas p ON p.id = np.prueba_id
              WHERE p.aula_id = a.id AND p.curso_id = c.id AND p.periodo_id = $2) AS "promedioMes"
       FROM asignaciones asg
       JOIN aulas a ON a.id = asg.aula_id
       JOIN cursos c ON c.id = asg.curso_id
      WHERE asg.docente_id = $1 AND a.anio_id = $3
      ORDER BY a.nivel, a.grado, a.seccion, c.id`,
    [req.usuario.id, periodo?.id ?? 0, anio?.id ?? 0],
  );
  res.json({ periodo, cursos: rows });
});

// GET /api/tipos-evaluacion → tipos activos con su peso
router.get('/tipos-evaluacion', async (req, res) => {
  const { rows } = await query('SELECT id, nombre, peso FROM tipos_evaluacion WHERE activo ORDER BY orden, id');
  res.json(rows);
});

/**
 * GET /api/registro-notas?aula=&curso=&tramo=N → registro tipo hoja de cálculo de un curso en un bimestre:
 * estudiantes en filas, evaluaciones en columnas, y el promedio del bimestre de cada estudiante.
 * Con ?mes=M, el bimestre que contiene ese mes. Sin ninguno, el bimestre del mes en curso.
 */
router.get('/registro-notas', async (req, res) => {
  const aulaId = idSchema.parse(req.query.aula);
  const cursoId = idSchema.parse(req.query.curso);
  const info = await obtenerCursoAulaPermitido(aulaId, cursoId, req.usuario);
  const tramos = await tramosDelAnio(info.anio_id);
  if (!tramos.length) throw new HttpError(409, 'El año escolar no tiene bimestres ni trimestres configurados');
  let tramo;
  if (req.query.tramo) {
    tramo = tramos.find((t) => t.numero === Number(req.query.tramo));
    if (!tramo) throw noEncontrado('Bimestre o trimestre');
  } else if (req.query.mes) {
    const mes = Number(req.query.mes);
    tramo = tramos.find((t) => mes >= t.mesInicio && mes <= t.mesFin);
    if (!tramo) throw noEncontrado('Bimestre o trimestre de ese mes');
  } else {
    const actual = await periodoActual(info.anio_id);
    tramo = tramos.find((t) => actual && actual.mes >= t.mesInicio && actual.mes <= t.mesFin) ?? tramos.at(-1);
  }

  const [{ rows: evaluaciones }, { rows: estudiantes }, { rows: tipos }, { rows: periodos }] = await Promise.all([
    query(
      `SELECT p.id, p.tipo_id AS "tipoId", p.fecha, p.tema, p.periodo_id AS "periodoId"
         FROM pruebas p JOIN periodos pe ON pe.id = p.periodo_id
        WHERE p.aula_id = $1 AND p.curso_id = $2 AND pe.anio_id = $3 AND pe.mes BETWEEN $4 AND $5
        ORDER BY p.fecha, p.id`,
      [aulaId, cursoId, info.anio_id, tramo.mesInicio, tramo.mesFin],
    ),
    query(SQL_ESTUDIANTES_AULA, [aulaId]),
    query('SELECT id, nombre, peso, activo FROM tipos_evaluacion ORDER BY orden, id'),
    query('SELECT id, anio, mes FROM periodos WHERE anio_id = $1 AND mes BETWEEN $2 AND $3 ORDER BY mes', [
      info.anio_id, tramo.mesInicio, tramo.mesFin,
    ]),
  ]);
  const ids = evaluaciones.map((e) => e.id);
  const [{ rows: notas }, { rows: pendientes }] = await Promise.all([
    query('SELECT prueba_id, estudiante_id, nota FROM notas_prueba WHERE prueba_id = ANY($1::int[])', [ids]),
    query(
      `SELECT id, prueba_id AS "pruebaId", estudiante_id AS "estudianteId", nota_nueva AS "notaNueva", motivo
         FROM correcciones WHERE estado = 'PENDIENTE' AND prueba_id = ANY($1::int[])`,
      [ids],
    ),
  ]);

  const pesos = Object.fromEntries(tipos.map((t) => [t.id, t.peso]));
  const tipoDe = new Map(evaluaciones.map((e) => [e.id, e.tipoId]));
  const notasPor = new Map(estudiantes.map((e) => [e.id, {}]));
  for (const n of notas) {
    const propias = notasPor.get(n.estudiante_id);
    if (propias) propias[n.prueba_id] = n.nota; // { pruebaId: nota }
  }

  res.json({
    info: {
      aulaId: info.aula_id,
      aula: info.aula,
      nivel: info.nivel,
      cursoId: info.curso_id,
      curso: info.curso,
      priorizado: info.priorizado,
      docente: info.docente,
      anioEstado: info.anio_estado,
      puedeEditar: puedeEditar(info, req.usuario),
    },
    tramos: tramos.map(({ numero, mesInicio, mesFin, cerrado, tipo }) => ({ numero, mesInicio, mesFin, cerrado, tipo })),
    tramo: { numero: tramo.numero, mesInicio: tramo.mesInicio, mesFin: tramo.mesFin, cerrado: tramo.cerrado, tipo: tramo.tipo },
    periodos,
    tipos,
    evaluaciones,
    correcciones: pendientes,
    estudiantes: estudiantes.map((e) => {
      const propias = notasPor.get(e.id);
      const promedio = promedioPorTipos(
        Object.entries(propias).map(([pruebaId, nota]) => ({ nota, tipoId: tipoDe.get(Number(pruebaId)) })),
        pesos,
      );
      return { ...e, notas: propias, promedio, literal: calificacionLiteral(promedio) };
    }),
  });
});

async function leerPrueba(id, usuario, opciones) {
  const { rows } = await query('SELECT * FROM pruebas WHERE id = $1', [id]);
  const prueba = rows[0];
  if (!prueba) throw noEncontrado('Evaluación');
  const info = await obtenerCursoAulaPermitido(prueba.aula_id, prueba.curso_id, usuario, opciones);
  return { prueba, info };
}

/** Las notas solo pueden ser de estudiantes del aula de la evaluación. */
async function validarEstudiantes(client, aulaId, ids) {
  if (!ids.length) return;
  const { rows } = await client.query(
    'SELECT count(*)::int AS n FROM matriculas WHERE estudiante_id = ANY($1::int[]) AND aula_id = $2',
    [ids, aulaId],
  );
  if (rows[0].n !== new Set(ids).size) throw new HttpError(400, 'Hay estudiantes que no pertenecen al aula');
}

async function reemplazarNotas(client, pruebaId, notas) {
  await client.query('DELETE FROM notas_prueba WHERE prueba_id = $1', [pruebaId]);
  if (!notas.length) return;
  await client.query(
    `INSERT INTO notas_prueba (prueba_id, estudiante_id, nota)
     SELECT $1, * FROM unnest($2::int[], $3::int[])`,
    [pruebaId, notas.map((n) => n.estudianteId), notas.map((n) => n.nota)],
  );
}

/** Mes de la fecha (dentro del año escolar del aula) con su bimestre abierto, y el tipo activo. */
async function validarFechaYTipo(info, fecha, tipoId) {
  const periodo = await periodoDeFecha(info.anio_id, fecha);
  if (!periodo) throw new HttpError(400, 'La fecha está fuera de los meses del año escolar');
  await exigirTramoAbierto(periodo.id);
  const { rows } = await query('SELECT activo FROM tipos_evaluacion WHERE id = $1', [tipoId]);
  if (!rows[0]) throw new HttpError(400, 'Tipo de evaluación desconocido');
  return periodo;
}

// GET /api/pruebas/:id → la evaluación con todos los estudiantes del aula y su nota (o null)
router.get('/pruebas/:id', async (req, res) => {
  const { prueba, info } = await leerPrueba(idParam(req), req.usuario);
  const { rows } = await query(
    `SELECT e.id, e.nombres, e.apellidos, e.codigo, np.nota
       FROM estudiantes e
       JOIN matriculas m ON m.estudiante_id = e.id
       LEFT JOIN notas_prueba np ON np.estudiante_id = e.id AND np.prueba_id = $1
      WHERE m.aula_id = $2 ORDER BY e.apellidos, e.nombres`,
    [prueba.id, prueba.aula_id],
  );
  res.json({ ...prueba, curso: info.curso, aula: info.aula, estudiantes: rows });
});

// POST /api/pruebas → nueva evaluación (columna del registro), con o sin notas
router.post('/pruebas', async (req, res) => {
  const d = pruebaCrearSchema.parse(req.body);
  const info = await obtenerCursoAulaPermitido(d.aulaId, d.cursoId, req.usuario, { editar: true });
  exigirAnioAbierto(info.anio_estado);
  const periodo = await validarFechaYTipo(info, d.fecha, d.tipoId);
  const prueba = await transaccion(async (client) => {
    const notas = d.notas ?? [];
    await validarEstudiantes(client, d.aulaId, notas.map((n) => n.estudianteId));
    const { rows } = await client.query(
      `INSERT INTO pruebas (aula_id, curso_id, periodo_id, tipo_id, semana, fecha, tema, creado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, tipo_id AS "tipoId", fecha, tema, periodo_id AS "periodoId"`,
      [d.aulaId, d.cursoId, periodo.id, d.tipoId, semanaDelMes(d.fecha), d.fecha, d.tema, req.usuario.id],
    );
    await reemplazarNotas(client, rows[0].id, notas);
    const nueva = { id: rows[0].id, aula_id: d.aulaId, curso_id: d.cursoId, fecha: d.fecha, tema: d.tema };
    await auditarNotas(client, nueva, new Map(), notas, { usuarioId: req.usuario.id });
    return rows[0];
  });
  req.log.info({ pruebaId: prueba.id, tipoId: d.tipoId }, 'Evaluación registrada');
  res.status(201).json(prueba);
});

// PUT /api/pruebas/:id → corrige tipo, fecha y tema (y las notas, si se envían)
router.put('/pruebas/:id', async (req, res) => {
  const { prueba, info } = await leerPrueba(idParam(req), req.usuario, { editar: true });
  exigirAnioAbierto(info.anio_estado);
  await exigirTramoAbierto(prueba.periodo_id);
  const d = pruebaDatosSchema.parse(req.body);
  const periodo = await validarFechaYTipo(info, d.fecha, d.tipoId);
  const actualizada = await transaccion(async (client) => {
    const { rows } = await client.query(
      `UPDATE pruebas SET tipo_id = $1, fecha = $2, tema = $3, periodo_id = $4, semana = $5 WHERE id = $6
       RETURNING id, tipo_id AS "tipoId", fecha, tema, periodo_id AS "periodoId"`,
      [d.tipoId, d.fecha, d.tema, periodo.id, semanaDelMes(d.fecha), prueba.id],
    );
    if (d.notas) {
      await validarEstudiantes(client, prueba.aula_id, d.notas.map((n) => n.estudianteId));
      const antes = await notasActuales(client, prueba.id);
      await reemplazarNotas(client, prueba.id, d.notas);
      await auditarNotas(client, { ...prueba, fecha: d.fecha, tema: d.tema }, antes, reemplazoCompleto(antes, d.notas), {
        usuarioId: req.usuario.id,
      });
    }
    return rows[0];
  });
  req.log.info({ pruebaId: prueba.id }, 'Evaluación actualizada');
  res.json(actualizada);
});

// PATCH /api/pruebas/:id/notas → guarda una o varias celdas del registro (nota null = quitarla)
router.patch('/pruebas/:id/notas', async (req, res) => {
  const { prueba, info } = await leerPrueba(idParam(req), req.usuario, { editar: true });
  exigirAnioAbierto(info.anio_estado);
  await exigirTramoAbierto(prueba.periodo_id);
  const { notas } = notasCeldaSchema.parse(req.body);
  await transaccion(async (client) => {
    await validarEstudiantes(client, prueba.aula_id, notas.map((n) => n.estudianteId));
    const antes = await notasActuales(client, prueba.id, notas.map((n) => n.estudianteId));
    await auditarNotas(client, prueba, antes, notas, { usuarioId: req.usuario.id });
    for (const n of notas) {
      if (n.nota == null) {
        await client.query('DELETE FROM notas_prueba WHERE prueba_id = $1 AND estudiante_id = $2', [prueba.id, n.estudianteId]);
      } else {
        await client.query(
          `INSERT INTO notas_prueba (prueba_id, estudiante_id, nota) VALUES ($1, $2, $3)
           ON CONFLICT (prueba_id, estudiante_id) DO UPDATE SET nota = EXCLUDED.nota`,
          [prueba.id, n.estudianteId, n.nota],
        );
      }
    }
  });
  res.json({ ok: true, guardadas: notas.length });
});

// DELETE /api/pruebas/:id
router.delete('/pruebas/:id', async (req, res) => {
  const { prueba, info } = await leerPrueba(idParam(req), req.usuario, { editar: true });
  exigirAnioAbierto(info.anio_estado);
  await exigirTramoAbierto(prueba.periodo_id);
  await transaccion(async (client) => {
    // Las notas de la evaluación borrada quedan en la auditoría como quitadas
    const antes = await notasActuales(client, prueba.id);
    const quitadas = [...antes.keys()].map((estudianteId) => ({ estudianteId, nota: null }));
    await auditarNotas(client, prueba, antes, quitadas, { usuarioId: req.usuario.id, origen: 'ELIMINACION' });
    await client.query('DELETE FROM pruebas WHERE id = $1', [prueba.id]);
  });
  req.log.info({ pruebaId: prueba.id }, 'Evaluación eliminada');
  res.status(204).end();
});

// POST /api/correcciones → pedir el cambio de una nota de un bimestre cerrado (lo decide la dirección)
router.post('/correcciones', async (req, res) => {
  const d = correccionSchema.parse(req.body);
  const { prueba, info } = await leerPrueba(d.pruebaId, req.usuario, { editar: true });
  exigirAnioAbierto(info.anio_estado);
  const tramo = await tramoDelPeriodo(prueba.periodo_id);
  if (!tramo?.cerrado) throw new HttpError(400, `El ${tramo ? nombreTramo(tramo) : 'bimestre'} está abierto: cambia la nota directamente`);
  await validarEstudiantes({ query }, prueba.aula_id, [d.estudianteId]);
  const { rows: actual } = await query('SELECT nota FROM notas_prueba WHERE prueba_id = $1 AND estudiante_id = $2', [
    prueba.id, d.estudianteId,
  ]);
  const notaAnterior = actual[0]?.nota ?? null;
  if (notaAnterior === d.notaNueva) throw new HttpError(400, 'La nota nueva es igual a la actual');
  const { rows } = await query(
    `INSERT INTO correcciones (prueba_id, estudiante_id, nota_anterior, nota_nueva, motivo, solicitada_por)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, estado`,
    [prueba.id, d.estudianteId, notaAnterior, d.notaNueva, d.motivo, req.usuario.id],
  );
  req.log.info({ correccionId: rows[0].id, pruebaId: prueba.id }, 'Corrección de nota solicitada');
  res.status(201).json(rows[0]);
});

export default router;
