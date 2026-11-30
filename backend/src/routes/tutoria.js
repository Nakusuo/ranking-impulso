import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { HttpError, noEncontrado } from '../errors.js';
import { obtenerAulaPermitida } from '../middleware/auth.js';
import { idParam, idSchema } from '../validacion.js';
import { exigirAnioAbierto, hoyLima, obtenerPeriodo, periodoActual } from '../services/anio.js';
import { cargarDatos, periodoAnterior } from '../services/datosAula.js';
import { promedioPonderado } from '../services/indice.js';
import { DIAS_MINIMOS_ASISTENCIA } from '../services/calificacion.js';
import {
  MENTOREADOS_POR_MENTOR,
  alertasDelEstudiante,
  estadoMentoria,
  sugerirParejas,
} from '../services/automatizacion.js';

// Herramientas del tutor (Parte 5): alertas tempranas (HU-30) y mentoría par con sus sesiones (HU-33).
const router = Router();

/** Mes de ?periodo=ID (del año del aula) o el mes en curso. */
async function periodoDeConsulta(req, aula) {
  if (!req.query.periodo) return periodoActual(aula.anio_id);
  const p = await obtenerPeriodo(idSchema.parse(req.query.periodo));
  if (p.anioId !== aula.anio_id) throw new HttpError(400, 'Ese mes no pertenece al año escolar del aula');
  return { id: p.id, anio: p.anio, mes: p.mes };
}

/* ---------- Alertas tempranas (HU-30) ---------- */

/**
 * Alertas del aula en un mes: quién entró a la Zona Impulso, quién bajó fuerte y quién acumula faltas.
 * Se calculan con las notas del mes aunque el tutor aún no registre los hábitos (para avisar a tiempo).
 */
export async function alertasDelAula(aula, periodo) {
  const anterior = await periodoAnterior(periodo);
  const [base, { rows: atendidas }] = await Promise.all([
    cargarDatos(aula.id, anterior ? [periodo.id, anterior.id] : [periodo.id]),
    query(
      `SELECT al.estudiante_id, al.tipo, al.comentario, al.atendida_en AS "atendidaEn", u.nombre AS "atendidaPor"
         FROM alertas_atendidas al LEFT JOIN usuarios u ON u.id = al.atendida_por
         JOIN matriculas m ON m.estudiante_id = al.estudiante_id AND m.aula_id = $1
        WHERE al.periodo_id = $2`,
      [aula.id, periodo.id],
    ),
  ]);
  const atendida = new Map(atendidas.map((a) => [`${a.estudiante_id}-${a.tipo}`, a]));
  const lista = [];
  for (const e of base.estudiantes) {
    const diaria = base.asistencia.get(`${e.id}-${periodo.id}`);
    const registro = base.registros.get(`${e.id}-${periodo.id}`);
    const alertas = alertasDelEstudiante({
      promedio: promedioPonderado(base.notas.get(`${e.id}-${periodo.id}`) ?? []),
      promedioAnterior: anterior ? promedioPonderado(base.notas.get(`${e.id}-${anterior.id}`) ?? []) : null,
      // Con asistencia diaria se cuentan las faltas; si no hay, el % que escribió el tutor
      faltas: diaria && diaria.dias >= DIAS_MINIMOS_ASISTENCIA ? diaria.faltas : null,
      asistenciaPct: registro?.asistencia_pct ?? null,
    });
    for (const a of alertas) {
      const at = atendida.get(`${e.id}-${a.tipo}`);
      lista.push({
        estudianteId: e.id,
        estudiante: `${e.nombres} ${e.apellidos}`,
        ...a,
        atendida: at ? { por: at.atendidaPor, en: at.atendidaEn, comentario: at.comentario } : null,
      });
    }
  }
  // Primero las que faltan atender
  lista.sort((a, b) => Number(Boolean(a.atendida)) - Number(Boolean(b.atendida)) || a.estudiante.localeCompare(b.estudiante, 'es'));
  return { periodoAnterior: anterior, alertas: lista };
}

// GET /api/aulas/:id/alertas?periodo=ID
router.get('/aulas/:id/alertas', async (req, res) => {
  const aula = await obtenerAulaPermitida(idParam(req), req.usuario);
  const periodo = await periodoDeConsulta(req, aula);
  if (!periodo) return res.json({ periodo: null, alertas: [] });
  res.json({ periodo, ...(await alertasDelAula(aula, periodo)) });
});

const atenderSchema = z.object({
  estudianteId: idSchema,
  periodoId: idSchema,
  tipo: z.enum(['BAJO_13', 'BAJA_FUERTE', 'FALTAS']),
  atendida: z.boolean(),
  comentario: z.string().trim().max(255).optional().nullable().transform((v) => v || null),
});

// PUT /api/aulas/:id/alertas → el tutor marca una alerta como atendida (con qué hizo) o la vuelve a abrir
router.put('/aulas/:id/alertas', async (req, res) => {
  const aula = await obtenerAulaPermitida(idParam(req), req.usuario);
  exigirAnioAbierto(aula.anio_estado);
  const d = atenderSchema.parse(req.body);
  const { rows } = await query('SELECT 1 FROM matriculas WHERE aula_id = $1 AND estudiante_id = $2', [aula.id, d.estudianteId]);
  if (!rows[0]) throw new HttpError(400, 'El estudiante no es de esta aula');
  if (d.atendida) {
    await query(
      `INSERT INTO alertas_atendidas (estudiante_id, periodo_id, tipo, comentario, atendida_por) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (estudiante_id, periodo_id, tipo) DO UPDATE SET comentario = EXCLUDED.comentario, atendida_por = EXCLUDED.atendida_por, atendida_en = now()`,
      [d.estudianteId, d.periodoId, d.tipo, d.comentario, req.usuario.id],
    );
  } else {
    await query('DELETE FROM alertas_atendidas WHERE estudiante_id = $1 AND periodo_id = $2 AND tipo = $3', [d.estudianteId, d.periodoId, d.tipo]);
  }
  res.json({ ok: true });
});

/* ---------- Mentoría par (HU-33) ---------- */

const SQL_MENTORIAS = `
  SELECT mt.id, mt.aula_id AS "aulaId", mt.estado, mt.objetivo, mt.inicio, mt.fin,
         mt.mentor_id AS "mentorId", me.nombres || ' ' || me.apellidos AS mentor,
         mt.mentoreado_id AS "mentoreadoId", mo.nombres || ' ' || mo.apellidos AS mentoreado,
         mt.curso_id AS "cursoId", c.nombre AS curso,
         (SELECT count(*)::int FROM sesiones_mentoria s WHERE s.mentoria_id = mt.id) AS sesiones,
         (SELECT count(*)::int FROM sesiones_mentoria s WHERE s.mentoria_id = mt.id AND s.asistio) AS asistidas,
         (SELECT max(s.fecha) FROM sesiones_mentoria s WHERE s.mentoria_id = mt.id) AS "ultimaSesion"
    FROM mentorias mt
    JOIN estudiantes me ON me.id = mt.mentor_id
    JOIN estudiantes mo ON mo.id = mt.mentoreado_id
    LEFT JOIN cursos c ON c.id = mt.curso_id`;

const conSeguimiento = (m, hoy) => ({
  ...m,
  seguimiento: m.estado === 'ACTIVA' ? estadoMentoria({ inicio: m.inicio, ultimaSesion: m.ultimaSesion, hoy }) : null,
});

/** Mentorías activas de un aula con su seguimiento (para el inicio y los pendientes). */
export async function mentoriasDelAula(aulaId, hoy = hoyLima()) {
  const { rows } = await query(`${SQL_MENTORIAS} WHERE mt.aula_id = $1 ORDER BY (mt.estado = 'ACTIVA') DESC, mt.inicio DESC`, [aulaId]);
  return rows.map((m) => conSeguimiento(m, hoy));
}

/** Quién puede ser mentor y quién necesita uno: beneficios aprobados este mes o el anterior. */
async function sugerenciasDelAula(aula, periodo, activas) {
  const anterior = await periodoAnterior(periodo);
  const ids = anterior ? [periodo.id, anterior.id] : [periodo.id];
  const [{ rows: decisiones }, base] = await Promise.all([
    query(
      `SELECT DISTINCT d.estudiante_id, d.beneficio_codigo FROM decisiones_beneficio d
         JOIN matriculas m ON m.estudiante_id = d.estudiante_id AND m.aula_id = $1
        WHERE d.periodo_id = ANY($2::int[]) AND d.estado = 'APROBADO' AND d.beneficio_codigo IN ('MENTOR_PAR', 'ACOMPANAMIENTO_MENTOR')`,
      [aula.id, ids],
    ),
    cargarDatos(aula.id, ids),
  ]);
  const notasDe = (id) => base.notas.get(`${id}-${periodo.id}`)?.length ? base.notas.get(`${id}-${periodo.id}`) : base.notas.get(`${id}-${anterior?.id}`) ?? [];
  const conMentor = new Set(activas.map((m) => m.mentoreadoId));
  const ocupados = new Map();
  for (const m of activas) ocupados.set(m.mentorId, (ocupados.get(m.mentorId) ?? 0) + 1);
  const nombre = new Map(base.estudiantes.map((e) => [e.id, `${e.nombres} ${e.apellidos}`]));
  const mentores = decisiones
    .filter((d) => d.beneficio_codigo === 'MENTOR_PAR' && !conMentor.has(d.estudiante_id))
    .map((d) => ({ id: d.estudiante_id, notas: notasDe(d.estudiante_id) }));
  const mentoreados = decisiones
    .filter((d) => d.beneficio_codigo === 'ACOMPANAMIENTO_MENTOR' && !conMentor.has(d.estudiante_id) && !ocupados.has(d.estudiante_id))
    .map((d) => ({ id: d.estudiante_id, notas: notasDe(d.estudiante_id), promedio: promedioPonderado(notasDe(d.estudiante_id)) }));
  return sugerirParejas(mentores, mentoreados, ocupados).map((p) => ({
    ...p,
    mentor: nombre.get(p.mentorId),
    mentoreado: nombre.get(p.mentoreadoId),
  }));
}

// GET /api/aulas/:id/mentorias → parejas del aula con su seguimiento, sugerencias y la lista para formar una a mano
router.get('/aulas/:id/mentorias', async (req, res) => {
  const aula = await obtenerAulaPermitida(idParam(req), req.usuario);
  const hoy = hoyLima();
  const [mentorias, periodo, { rows: estudiantes }, { rows: cursos }] = await Promise.all([
    mentoriasDelAula(aula.id, hoy),
    periodoActual(aula.anio_id),
    query(
      `SELECT e.id, e.nombres || ' ' || e.apellidos AS nombre FROM estudiantes e JOIN matriculas m ON m.estudiante_id = e.id
        WHERE m.aula_id = $1 ORDER BY e.apellidos, e.nombres`,
      [aula.id],
    ),
    query('SELECT id, nombre FROM cursos WHERE nivel = $1 AND activo ORDER BY priorizado DESC, id', [aula.nivel]),
  ]);
  const activas = mentorias.filter((m) => m.estado === 'ACTIVA');
  const sugerencias = periodo && aula.anio_estado !== 'CERRADO' ? await sugerenciasDelAula(aula, periodo, activas) : [];
  res.json({ hoy, maxPorMentor: MENTOREADOS_POR_MENTOR, mentorias, sugerencias, estudiantes, cursos });
});

const mentoriaSchema = z.object({
  mentorId: idSchema,
  mentoreadoId: idSchema,
  cursoId: idSchema.nullable().optional(),
  objetivo: z.string().trim().min(5, 'Escribe el objetivo (mínimo 5 caracteres)').max(200),
});

// POST /api/aulas/:id/mentorias → el tutor forma una pareja
router.post('/aulas/:id/mentorias', async (req, res) => {
  const aula = await obtenerAulaPermitida(idParam(req), req.usuario);
  exigirAnioAbierto(aula.anio_estado);
  const d = mentoriaSchema.parse(req.body);
  if (d.mentorId === d.mentoreadoId) throw new HttpError(400, 'El mentor y el compañero deben ser distintos');
  const { rows } = await query(
    `SELECT count(*)::int AS n,
            (SELECT count(*)::int FROM mentorias WHERE mentor_id = $2 AND estado = 'ACTIVA') AS carga
       FROM matriculas WHERE aula_id = $1 AND estudiante_id = ANY($3::int[])`,
    [aula.id, d.mentorId, [d.mentorId, d.mentoreadoId]],
  );
  if (rows[0].n !== 2) throw new HttpError(400, 'Los dos estudiantes deben ser de esta aula');
  if (rows[0].carga >= MENTOREADOS_POR_MENTOR) {
    throw new HttpError(409, `Ese mentor ya acompaña a ${MENTOREADOS_POR_MENTOR} compañeros`);
  }
  const { rows: creada } = await query(
    `INSERT INTO mentorias (aula_id, mentor_id, mentoreado_id, curso_id, objetivo, inicio, creada_por)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [aula.id, d.mentorId, d.mentoreadoId, d.cursoId ?? null, d.objetivo, hoyLima(), req.usuario.id],
  );
  req.log.info({ mentoriaId: creada[0].id, aulaId: aula.id }, 'Mentoría par creada');
  res.status(201).json(creada[0]);
});

/** La mentoría con permiso sobre su aula. */
async function mentoriaPermitida(id, usuario) {
  const { rows } = await query(`${SQL_MENTORIAS} WHERE mt.id = $1`, [id]);
  if (!rows[0]) throw noEncontrado('Mentoría');
  const aula = await obtenerAulaPermitida(rows[0].aulaId, usuario);
  return { mentoria: rows[0], aula };
}

// PUT /api/mentorias/:id { estado, objetivo } → terminarla o reactivarla, o cambiar el objetivo
router.put('/mentorias/:id', async (req, res) => {
  const { mentoria, aula } = await mentoriaPermitida(idParam(req), req.usuario);
  exigirAnioAbierto(aula.anio_estado);
  const d = z
    .object({ estado: z.enum(['ACTIVA', 'TERMINADA']), objetivo: z.string().trim().min(5).max(200).optional() })
    .parse(req.body);
  await query(
    `UPDATE mentorias SET estado = $1, objetivo = coalesce($2, objetivo), fin = CASE WHEN $1 = 'TERMINADA' THEN $3::date END WHERE id = $4`,
    [d.estado, d.objetivo ?? null, hoyLima(), mentoria.id],
  );
  res.json({ ok: true });
});

// GET /api/mentorias/:id/sesiones
router.get('/mentorias/:id/sesiones', async (req, res) => {
  const { mentoria } = await mentoriaPermitida(idParam(req), req.usuario);
  const { rows } = await query(
    `SELECT s.id, s.fecha, s.tema, s.asistio, s.avance, s.nota, u.nombre AS "registradaPor"
       FROM sesiones_mentoria s LEFT JOIN usuarios u ON u.id = s.registrada_por
      WHERE s.mentoria_id = $1 ORDER BY s.fecha DESC`,
    [mentoria.id],
  );
  res.json({ mentoria: conSeguimiento(mentoria, hoyLima()), sesiones: rows });
});

const sesionSchema = z
  .object({
    fecha: z.iso.date('Fecha inválida'),
    tema: z.string().trim().min(3, 'Escribe qué trabajaron').max(120),
    asistio: z.boolean(),
    avance: z.enum(['BIEN', 'REGULAR', 'DIFICIL']).nullable().optional(),
    nota: z.string().trim().max(300).optional().nullable().transform((v) => v || null),
  })
  .transform((s) => ({ ...s, avance: s.asistio ? s.avance ?? null : null }));

// POST /api/mentorias/:id/sesiones → registra una sesión (una por día)
router.post('/mentorias/:id/sesiones', async (req, res) => {
  const { mentoria, aula } = await mentoriaPermitida(idParam(req), req.usuario);
  exigirAnioAbierto(aula.anio_estado);
  const d = sesionSchema.parse(req.body);
  if (d.fecha > hoyLima()) throw new HttpError(400, 'La fecha no puede ser futura', [{ campo: 'fecha', mensaje: 'No puede ser futura' }]);
  if (d.fecha < mentoria.inicio) throw new HttpError(400, 'La fecha es anterior al inicio de la mentoría', [{ campo: 'fecha', mensaje: 'Antes del inicio' }]);
  try {
    const { rows } = await query(
      `INSERT INTO sesiones_mentoria (mentoria_id, fecha, tema, asistio, avance, nota, registrada_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [mentoria.id, d.fecha, d.tema, d.asistio, d.avance, d.nota, req.usuario.id],
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'Ya hay una sesión registrada ese día');
    throw err;
  }
});

// DELETE /api/sesiones-mentoria/:id
router.delete('/sesiones-mentoria/:id', async (req, res) => {
  const { rows } = await query('SELECT mentoria_id FROM sesiones_mentoria WHERE id = $1', [idParam(req)]);
  if (!rows[0]) throw noEncontrado('Sesión');
  const { aula } = await mentoriaPermitida(rows[0].mentoria_id, req.usuario);
  exigirAnioAbierto(aula.anio_estado);
  await query('DELETE FROM sesiones_mentoria WHERE id = $1', [idParam(req)]);
  res.status(204).end();
});

export default router;
