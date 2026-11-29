import { Router } from 'express';
import { query, transaccion } from '../db.js';
import { HttpError, noEncontrado } from '../errors.js';
import { obtenerCursoAulaPermitido } from '../middleware/auth.js';
import { idParam, idSchema, pruebaCrearSchema, pruebaDatosSchema } from '../validacion.js';
import { anioActivo, exigirAnioAbierto, obtenerPeriodo, periodoActual } from '../services/anio.js';
import { SQL_ESTUDIANTES_AULA } from '../services/datosAula.js';

// Pruebas semanales: el profesor de cada curso registra la nota de cada estudiante.
const router = Router();

/** El mes debe ser del mismo año escolar que el aula. */
async function periodoDeAula(periodoId, info) {
  const periodo = await obtenerPeriodo(periodoId);
  if (periodo.anioId !== info.anio_id) throw new HttpError(400, 'Ese mes no pertenece al año escolar del aula');
  return periodo;
}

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

// GET /api/pruebas?aula=&curso=&periodo= → pruebas del mes de un curso en un aula
router.get('/pruebas', async (req, res) => {
  const aulaId = idSchema.parse(req.query.aula);
  const cursoId = idSchema.parse(req.query.curso);
  const periodoId = idSchema.parse(req.query.periodo);
  const info = await obtenerCursoAulaPermitido(aulaId, cursoId, req.usuario);
  await periodoDeAula(periodoId, info);
  const { rows } = await query(
    `SELECT p.id, p.semana, p.fecha, p.tema,
            count(np.*)::int AS "conNota",
            round(avg(np.nota), 1)::float AS promedio,
            count(np.*) FILTER (WHERE np.nota <= 10)::int AS "desaprobados"
       FROM pruebas p LEFT JOIN notas_prueba np ON np.prueba_id = p.id
      WHERE p.aula_id = $1 AND p.curso_id = $2 AND p.periodo_id = $3
      GROUP BY p.id ORDER BY p.semana`,
    [aulaId, cursoId, periodoId],
  );
  const { rows: estudiantes } = await query(SQL_ESTUDIANTES_AULA, [aulaId]);
  res.json({
    info: {
      ...info,
      puedeEditar: info.anio_estado !== 'CERRADO' && (info.docente_id === req.usuario.id || req.usuario.rol === 'DIRECTOR'),
    },
    totalEstudiantes: estudiantes.length,
    estudiantes,
    pruebas: rows,
  });
});

async function leerPrueba(id, usuario, opciones) {
  const { rows } = await query('SELECT * FROM pruebas WHERE id = $1', [id]);
  const prueba = rows[0];
  if (!prueba) throw noEncontrado('Prueba');
  const info = await obtenerCursoAulaPermitido(prueba.aula_id, prueba.curso_id, usuario, opciones);
  return { prueba, info };
}

/** Las notas solo pueden ser de estudiantes del aula de la prueba. */
async function validarEstudiantes(client, aulaId, notas) {
  if (!notas.length) return;
  const ids = notas.map((n) => n.estudianteId);
  const { rows } = await client.query(
    'SELECT count(*)::int AS n FROM matriculas WHERE estudiante_id = ANY($1::int[]) AND aula_id = $2',
    [ids, aulaId],
  );
  if (rows[0].n !== ids.length) throw new HttpError(400, 'Hay estudiantes que no pertenecen al aula');
}

async function guardarNotas(client, pruebaId, notas) {
  await client.query('DELETE FROM notas_prueba WHERE prueba_id = $1', [pruebaId]);
  if (!notas.length) return;
  await client.query(
    `INSERT INTO notas_prueba (prueba_id, estudiante_id, nota)
     SELECT $1, * FROM unnest($2::int[], $3::int[])`,
    [pruebaId, notas.map((n) => n.estudianteId), notas.map((n) => n.nota)],
  );
}

// GET /api/pruebas/:id → la prueba con todos los estudiantes del aula y su nota (o null)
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

// POST /api/pruebas → registra una prueba semanal con sus notas
router.post('/pruebas', async (req, res) => {
  const d = pruebaCrearSchema.parse(req.body);
  const info = await obtenerCursoAulaPermitido(d.aulaId, d.cursoId, req.usuario, { editar: true });
  exigirAnioAbierto(info.anio_estado);
  await periodoDeAula(d.periodoId, info);
  const prueba = await transaccion(async (client) => {
    await validarEstudiantes(client, d.aulaId, d.notas);
    const { rows } = await client.query(
      `INSERT INTO pruebas (aula_id, curso_id, periodo_id, semana, fecha, tema, creado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [d.aulaId, d.cursoId, d.periodoId, d.semana, d.fecha, d.tema, req.usuario.id],
    );
    await guardarNotas(client, rows[0].id, d.notas);
    return rows[0];
  });
  req.log.info({ pruebaId: prueba.id, notas: d.notas.length }, 'Prueba semanal registrada');
  res.status(201).json(prueba);
});

// PUT /api/pruebas/:id → corrige datos y notas de la prueba
router.put('/pruebas/:id', async (req, res) => {
  const { prueba, info } = await leerPrueba(idParam(req), req.usuario, { editar: true });
  exigirAnioAbierto(info.anio_estado);
  const d = pruebaDatosSchema.parse(req.body);
  const actualizada = await transaccion(async (client) => {
    await validarEstudiantes(client, prueba.aula_id, d.notas);
    const { rows } = await client.query(
      'UPDATE pruebas SET semana = $1, fecha = $2, tema = $3 WHERE id = $4 RETURNING *',
      [d.semana, d.fecha, d.tema, prueba.id],
    );
    await guardarNotas(client, prueba.id, d.notas);
    return rows[0];
  });
  req.log.info({ pruebaId: prueba.id, notas: d.notas.length }, 'Prueba semanal actualizada');
  res.json(actualizada);
});

// DELETE /api/pruebas/:id
router.delete('/pruebas/:id', async (req, res) => {
  const { prueba, info } = await leerPrueba(idParam(req), req.usuario, { editar: true });
  exigirAnioAbierto(info.anio_estado);
  await query('DELETE FROM pruebas WHERE id = $1', [prueba.id]);
  req.log.info({ pruebaId: prueba.id }, 'Prueba semanal eliminada');
  res.status(204).end();
});

export default router;
