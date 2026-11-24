import { Router } from 'express';
import { query } from '../db.js';
import { noEncontrado } from '../errors.js';
import { obtenerAulaPermitida } from '../middleware/auth.js';
import { idParam, idSchema } from '../validacion.js';
import { calcularRanking } from '../services/indice.js';

const router = Router();

// Promedio ponderado (cursos priorizados x2) de cada registro mensual, redondeado igual que en services/indice.js
const SQL_PROMEDIOS = `
  SELECT r.id AS registro_id, r.estudiante_id, r.periodo_id, e.aula_id,
         round(sum(n.nota * CASE WHEN c.priorizado THEN 2 ELSE 1 END)::numeric
               / sum(CASE WHEN c.priorizado THEN 2 ELSE 1 END), 2) AS promedio
    FROM registros_mensuales r
    JOIN estudiantes e ON e.id = r.estudiante_id
    JOIN notas n ON n.registro_id = r.id
    JOIN cursos c ON c.id = n.curso_id
   GROUP BY r.id, e.aula_id`;

// GET /api/aulas → aulas del tutor (el director ve todas), con el resumen del último mes
router.get('/', async (req, res) => {
  const esDirector = req.usuario.rol === 'DIRECTOR';
  const { rows: ultimo } = await query('SELECT id, anio, mes FROM periodos ORDER BY anio DESC, mes DESC LIMIT 1');
  const periodo = ultimo[0] ?? null;
  const { rows } = await query(
    `WITH prom AS (${SQL_PROMEDIOS})
     SELECT a.id, a.nombre, a.nivel, a.grado, u.nombre AS tutor,
            (SELECT count(*)::int FROM estudiantes e WHERE e.aula_id = a.id) AS total_estudiantes,
            count(p.registro_id)::int AS registrados,
            count(p.registro_id) FILTER (WHERE p.promedio <= 13)::int AS en_impulso,
            round(avg(p.promedio), 2)::float AS promedio
       FROM aulas a
       JOIN usuarios u ON u.id = a.tutor_id
       LEFT JOIN prom p ON p.aula_id = a.id AND p.periodo_id = $3
      WHERE $1::boolean OR a.tutor_id = $2
      GROUP BY a.id, u.nombre
      ORDER BY a.nivel, a.grado, a.nombre`,
    [esDirector, req.usuario.id, periodo?.id ?? 0],
  );
  res.json({ periodo, aulas: rows });
});

// GET /api/aulas/:id → datos de un aula
router.get('/:id', async (req, res) => {
  res.json(await obtenerAulaPermitida(idParam(req), req.usuario));
});

// GET /api/aulas/:id/evolucion → por cada mes: evaluados, promedio del aula y cuántos en Zona Impulso
router.get('/:id/evolucion', async (req, res) => {
  const aula = await obtenerAulaPermitida(idParam(req), req.usuario);
  const { rows } = await query(
    `WITH prom AS (${SQL_PROMEDIOS})
     SELECT pe.id, pe.anio, pe.mes,
            count(p.registro_id)::int AS evaluados,
            round(avg(p.promedio), 2)::float AS promedio,
            count(p.registro_id) FILTER (WHERE p.promedio <= 13)::int AS en_impulso
       FROM periodos pe
       LEFT JOIN prom p ON p.periodo_id = pe.id AND p.aula_id = $1
      GROUP BY pe.id
      ORDER BY pe.anio, pe.mes`,
    [aula.id],
  );
  res.json(rows);
});

// GET /api/aulas/:id/estudiantes
router.get('/:id/estudiantes', async (req, res) => {
  const aula = await obtenerAulaPermitida(idParam(req), req.usuario);
  const { rows } = await query(
    `SELECT id, nombres, apellidos, codigo, aula_id AS "aulaId"
       FROM estudiantes WHERE aula_id = $1 ORDER BY apellidos, nombres`,
    [aula.id],
  );
  res.json(rows);
});

async function obtenerPeriodo(req) {
  const periodoId = idSchema.parse(req.query.periodo);
  const { rows } = await query('SELECT id, anio, mes FROM periodos WHERE id = $1', [periodoId]);
  if (!rows[0]) throw noEncontrado('Periodo');
  return rows[0];
}

/** Registros (con notas) de los estudiantes de un aula para una lista de periodos. */
async function registrosDeAula(aulaId, periodoIds) {
  const { rows } = await query(
    `SELECT r.*, n.curso_id, n.nota, c.priorizado
       FROM registros_mensuales r
       JOIN estudiantes e ON e.id = r.estudiante_id
       LEFT JOIN notas n ON n.registro_id = r.id
       LEFT JOIN cursos c ON c.id = n.curso_id
      WHERE e.aula_id = $1 AND r.periodo_id = ANY($2::int[])
      ORDER BY r.id, c.id`,
    [aulaId, periodoIds],
  );
  // Agrupa las filas (una por nota) en un registro con su lista de notas.
  const porClave = new Map(); // "estudianteId-periodoId" → registro
  for (const f of rows) {
    const clave = `${f.estudiante_id}-${f.periodo_id}`;
    if (!porClave.has(clave)) {
      porClave.set(clave, {
        id: f.id,
        estudianteId: f.estudiante_id,
        periodoId: f.periodo_id,
        asistencia_pct: f.asistencia_pct,
        puntualidad_pct: f.puntualidad_pct,
        tareas_pct: f.tareas_pct,
        lectura_pct: f.lectura_pct,
        conv_participacion: f.conv_participacion,
        conv_respeto: f.conv_respeto,
        conv_equipo: f.conv_equipo,
        actualizadoEn: f.actualizado_en,
        notas: [],
      });
    }
    if (f.curso_id != null) {
      porClave.get(clave).notas.push({ cursoId: f.curso_id, nota: f.nota, priorizado: f.priorizado });
    }
  }
  return porClave;
}

// GET /api/aulas/:id/registros?periodo=ID → estudiantes del aula con su registro del mes (o null)
router.get('/:id/registros', async (req, res) => {
  const aula = await obtenerAulaPermitida(idParam(req), req.usuario);
  const periodo = await obtenerPeriodo(req);
  const [{ rows: estudiantes }, registros] = await Promise.all([
    query('SELECT id, nombres, apellidos, codigo FROM estudiantes WHERE aula_id = $1 ORDER BY apellidos, nombres', [aula.id]),
    registrosDeAula(aula.id, [periodo.id]),
  ]);
  res.json({
    aula,
    periodo,
    estudiantes: estudiantes.map((e) => ({ ...e, registro: registros.get(`${e.id}-${periodo.id}`) ?? null })),
  });
});

// GET /api/aulas/:id/ranking?periodo=ID → índice, puesto y zona de cada estudiante
router.get('/:id/ranking', async (req, res) => {
  const aula = await obtenerAulaPermitida(idParam(req), req.usuario);
  const periodo = await obtenerPeriodo(req);

  // Mes anterior con datos (para calcular la mejora)
  const { rows: previos } = await query(
    `SELECT id, anio, mes FROM periodos WHERE (anio, mes) < ($1, $2) ORDER BY anio DESC, mes DESC LIMIT 1`,
    [periodo.anio, periodo.mes],
  );
  const anterior = previos[0] ?? null;

  const [{ rows: estudiantes }, registros] = await Promise.all([
    query('SELECT id, nombres, apellidos, codigo FROM estudiantes WHERE aula_id = $1', [aula.id]),
    registrosDeAula(aula.id, anterior ? [periodo.id, anterior.id] : [periodo.id]),
  ]);

  const datos = estudiantes.map((e) => {
    const actual = registros.get(`${e.id}-${periodo.id}`) ?? null;
    const previo = anterior ? registros.get(`${e.id}-${anterior.id}`) : null;
    return { ...e, registro: actual, notas: actual?.notas ?? [], notasAnteriores: previo?.notas ?? [] };
  });

  res.json({ aula, periodo, periodoAnterior: anterior, ...calcularRanking(datos, aula.nivel) });
});

export default router;
