import { Router } from 'express';
import { query } from '../db.js';
import { HttpError, noEncontrado } from '../errors.js';
import { obtenerAulaPermitida } from '../middleware/auth.js';
import { decisionSchema, idParam, idSchema, metaCrearSchema, metaSchema } from '../validacion.js';
import { esCierreDelAnio, rankingsDelAnio } from '../services/datosAula.js';
import { BENEFICIO, proponerAnuales, proponerMensuales, resumenAnual, sugerirMetas } from '../services/beneficios.js';

// Beneficios e impulsos: el sistema propone y el tutor aprueba o descarta.
const router = Router();

async function aulaDeEstudiante(estudianteId, usuario) {
  const { rows } = await query('SELECT aula_id FROM estudiantes WHERE id = $1', [estudianteId]);
  if (!rows[0]) throw noEncontrado('Estudiante');
  return obtenerAulaPermitida(rows[0].aula_id, usuario);
}

/**
 * Calcula las propuestas del mes (y las anuales si es el cierre del año) y las mezcla
 * con lo que el tutor ya decidió. Lo aprobado se mantiene aunque la regla ya no lo proponga.
 */
export async function beneficiosDelAula(aula, periodo) {
  const meses = await rankingsDelAnio(aula, periodo);
  const actual = meses.at(-1);
  if (!actual || actual.periodo.id !== periodo.id) throw noEncontrado('Periodo');

  let propuestas = proponerMensuales(actual.resultado, actual.datos, aula);
  const cierre = await esCierreDelAnio(periodo);
  const anual = resumenAnual(meses.map((m) => m.resultado));
  if (cierre) propuestas = propuestas.concat(proponerAnuales(anual, aula, meses.length));

  const [{ rows: decisiones }, { rows: metas }] = await Promise.all([
    query(
      `SELECT d.*, u.nombre AS decidido_por_nombre FROM decisiones_beneficio d
         JOIN estudiantes e ON e.id = d.estudiante_id
         LEFT JOIN usuarios u ON u.id = d.decidido_por
        WHERE e.aula_id = $1 AND d.periodo_id = $2`,
      [aula.id, periodo.id],
    ),
    query(
      `SELECT m.id, m.estudiante_id AS "estudianteId", m.descripcion, m.estado, m.creada_en AS "creadaEn"
         FROM metas m JOIN estudiantes e ON e.id = m.estudiante_id
        WHERE e.aula_id = $1 AND m.periodo_id = $2 ORDER BY m.id`,
      [aula.id, periodo.id],
    ),
  ]);

  const clave = (estId, codigo) => `${estId}-${codigo}`;
  const decididas = new Map(decisiones.map((d) => [clave(d.estudiante_id, d.beneficio_codigo), d]));
  const items = new Map();
  for (const p of propuestas) {
    const d = decididas.get(clave(p.estudianteId, p.codigo));
    items.set(clave(p.estudianteId, p.codigo), {
      ...p,
      estado: d?.estado ?? 'PROPUESTO',
      decididoPor: d?.decidido_por_nombre ?? null,
    });
  }
  // Aprobados que la regla ya no propone (no se quitan)
  for (const d of decisiones) {
    if (!items.has(clave(d.estudiante_id, d.beneficio_codigo)) && d.estado === 'APROBADO') {
      items.set(clave(d.estudiante_id, d.beneficio_codigo), {
        estudianteId: d.estudiante_id, codigo: d.beneficio_codigo, motivo: d.motivo, estado: 'APROBADO', decididoPor: d.decidido_por_nombre,
      });
    }
  }

  const porEstudiante = new Map(actual.resultado.ranking.map((e) => [e.id, e]));
  const datosPor = new Map(actual.datos.map((d) => [d.id, d]));
  const estudiantes = new Map();
  for (const it of items.values()) {
    const base = porEstudiante.get(it.estudianteId) ?? datosPor.get(it.estudianteId);
    if (!estudiantes.has(it.estudianteId)) {
      estudiantes.set(it.estudianteId, {
        id: it.estudianteId,
        nombres: base?.nombres,
        apellidos: base?.apellidos,
        zona: porEstudiante.get(it.estudianteId)?.zona ?? null,
        puesto: porEstudiante.get(it.estudianteId)?.puesto ?? null,
        promedio: porEstudiante.get(it.estudianteId)?.promedio ?? null,
        beneficios: [],
        metas: [],
        sugerencias: [],
      });
    }
    estudiantes.get(it.estudianteId).beneficios.push({ ...it, ...BENEFICIO[it.codigo] });
  }
  for (const m of metas) {
    const e = estudiantes.get(m.estudianteId);
    if (e) e.metas.push(m);
  }
  for (const e of estudiantes.values()) {
    if (e.zona === 'IMPULSO') {
      const propias = new Set(e.metas.map((m) => m.descripcion));
      e.sugerencias = sugerirMetas(datosPor.get(e.id), periodo).filter((s) => !propias.has(s));
    }
  }

  const lista = [...estudiantes.values()].sort((a, b) => (a.puesto ?? 999) - (b.puesto ?? 999));
  const todos = lista.flatMap((e) => e.beneficios);
  return {
    aula,
    periodo,
    cierreDelAnio: cierre,
    resumen: {
      propuestos: todos.filter((b) => b.estado === 'PROPUESTO').length,
      aprobados: todos.filter((b) => b.estado === 'APROBADO').length,
      descartados: todos.filter((b) => b.estado === 'DESCARTADO').length,
      metas: metas.length,
    },
    anual: cierre ? anual.slice(0, 10) : [],
    estudiantes: lista,
  };
}

// GET /api/aulas/:id/beneficios?periodo=ID
router.get('/aulas/:id/beneficios', async (req, res) => {
  const aula = await obtenerAulaPermitida(idParam(req), req.usuario);
  const periodoId = idSchema.parse(req.query.periodo);
  const { rows } = await query('SELECT id, anio, mes FROM periodos WHERE id = $1', [periodoId]);
  if (!rows[0]) throw noEncontrado('Periodo');
  res.json(await beneficiosDelAula(aula, rows[0]));
});

// PUT /api/beneficios/decision → aprobar, descartar o volver a "propuesto"
router.put('/beneficios/decision', async (req, res) => {
  const d = decisionSchema.parse(req.body);
  if (!BENEFICIO[d.codigo]) throw new HttpError(400, 'Beneficio desconocido');
  await aulaDeEstudiante(d.estudianteId, req.usuario);
  if (d.estado === 'PROPUESTO') {
    await query(
      'DELETE FROM decisiones_beneficio WHERE estudiante_id = $1 AND beneficio_codigo = $2 AND periodo_id = $3',
      [d.estudianteId, d.codigo, d.periodoId],
    );
  } else {
    await query(
      `INSERT INTO decisiones_beneficio (estudiante_id, beneficio_codigo, periodo_id, estado, motivo, decidido_por)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (estudiante_id, beneficio_codigo, periodo_id)
       DO UPDATE SET estado = EXCLUDED.estado, motivo = EXCLUDED.motivo, decidido_por = EXCLUDED.decidido_por, decidido_en = now()`,
      [d.estudianteId, d.codigo, d.periodoId, d.estado, d.motivo, req.usuario.id],
    );
  }
  req.log.info({ estudianteId: d.estudianteId, beneficio: d.codigo, estado: d.estado }, 'Decisión de beneficio');
  res.json({ ok: true, estado: d.estado });
});

// POST /api/metas → nuevo impulso (meta corta) para un estudiante
router.post('/metas', async (req, res) => {
  const d = metaCrearSchema.parse(req.body);
  await aulaDeEstudiante(d.estudianteId, req.usuario);
  const { rows } = await query(
    `INSERT INTO metas (estudiante_id, periodo_id, descripcion, estado, creada_por)
     VALUES ($1, $2, $3, $4, $5) RETURNING id, estudiante_id AS "estudianteId", descripcion, estado`,
    [d.estudianteId, d.periodoId, d.descripcion, d.estado ?? 'EN_CURSO', req.usuario.id],
  );
  req.log.info({ metaId: rows[0].id, estudianteId: d.estudianteId }, 'Impulso creado');
  res.status(201).json(rows[0]);
});

async function metaPermitida(id, usuario) {
  const { rows } = await query('SELECT * FROM metas WHERE id = $1', [id]);
  if (!rows[0]) throw noEncontrado('Meta');
  await aulaDeEstudiante(rows[0].estudiante_id, usuario);
  return rows[0];
}

// PUT /api/metas/:id → cambiar texto o estado (en curso, lograda, no lograda)
router.put('/metas/:id', async (req, res) => {
  const meta = await metaPermitida(idParam(req), req.usuario);
  const d = metaSchema.parse(req.body);
  const { rows } = await query(
    'UPDATE metas SET descripcion = $1, estado = $2 WHERE id = $3 RETURNING id, estudiante_id AS "estudianteId", descripcion, estado',
    [d.descripcion, d.estado ?? meta.estado, meta.id],
  );
  res.json(rows[0]);
});

// DELETE /api/metas/:id
router.delete('/metas/:id', async (req, res) => {
  const meta = await metaPermitida(idParam(req), req.usuario);
  await query('DELETE FROM metas WHERE id = $1', [meta.id]);
  res.status(204).end();
});

export default router;
