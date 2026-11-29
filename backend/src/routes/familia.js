import { Router } from 'express';
import { query } from '../db.js';
import { HttpError } from '../errors.js';
import { idParam } from '../validacion.js';
import { avanceDelEstudiante, fichaEstudiante, libretaDelEstudiante } from '../services/portal.js';
import { consejosEnCasa } from '../services/familia.js';
import { resumenAsistencia } from '../services/calificacion.js';

// Portal de la familia: el apoderado solo ve a sus hijos, y nunca el ranking ni los nombres de otros estudiantes.
const router = Router();

/** El estudiante, si es hijo del apoderado. */
async function hijoPermitido(apoderadoId, estudianteId) {
  const { rows } = await query('SELECT parentesco FROM vinculos_familia WHERE apoderado_id = $1 AND estudiante_id = $2', [
    apoderadoId,
    estudianteId,
  ]);
  if (!rows[0]) throw new HttpError(403, 'Solo puedes ver a tus hijos');
  return fichaEstudiante({ estudianteId });
}

// GET /api/familia/hijos → hijos vinculados con su aula actual y su zona del mes en curso
router.get('/familia/hijos', async (req, res) => {
  const { rows } = await query(
    `SELECT e.id, e.nombres, e.apellidos, v.parentesco, a.nombre AS aula, a.nivel, u.nombre AS tutor,
            (SELECT count(*)::int FROM mensajes ms
              WHERE ms.aula_id = a.id AND (ms.estudiante_id IS NULL OR ms.estudiante_id = e.id)
                AND NOT EXISTS (SELECT 1 FROM mensajes_leidos l WHERE l.mensaje_id = ms.id AND l.usuario_id = $1)) AS "sinLeer"
       FROM vinculos_familia v
       JOIN estudiantes e ON e.id = v.estudiante_id
       LEFT JOIN LATERAL (
         SELECT m.aula_id FROM matriculas m JOIN anios_escolares an ON an.id = m.anio_id
          WHERE m.estudiante_id = e.id AND an.estado <> 'PREPARACION' ORDER BY an.anio DESC LIMIT 1
       ) ult ON true
       LEFT JOIN aulas a ON a.id = ult.aula_id
       LEFT JOIN usuarios u ON u.id = a.tutor_id
      WHERE v.apoderado_id = $1
      ORDER BY a.nivel DESC, a.grado DESC, e.nombres`,
    [req.usuario.id],
  );
  res.json(rows);
});

// GET /api/familia/hijos/:id/avance?periodo=ID → lo mismo que ve el estudiante, más la asistencia y los consejos para casa
router.get('/familia/hijos/:id/avance', async (req, res) => {
  const hijo = await hijoPermitido(req.usuario.id, idParam(req));
  const avance = await avanceDelEstudiante(hijo, req.query.periodo, { paraFamilia: true });
  const { rows } = await query(
    `SELECT array_agg(estado::text) AS estados FROM asistencias
      WHERE estudiante_id = $1 AND extract(year FROM fecha) = $2 AND extract(month FROM fecha) = $3`,
    [hijo.id, avance.periodo.anio, avance.periodo.mes],
  );
  const metasMes = avance.metas.filter((m) => m.periodoId === avance.periodo.id);
  res.json({
    ...avance,
    asistenciaDiaria: rows[0].estados ? resumenAsistencia(rows[0].estados) : null,
    consejos: consejosEnCasa({
      nombre: hijo.nombres.split(' ')[0],
      zona: avance.actual?.zona ?? null,
      notasPorCurso: avance.notasPorCurso,
      habitos: avance.habitos,
      metas: metasMes,
    }),
  });
});

// GET /api/familia/hijos/:id/libreta?tramo=N
router.get('/familia/hijos/:id/libreta', async (req, res) => {
  const hijo = await hijoPermitido(req.usuario.id, idParam(req));
  res.json(await libretaDelEstudiante(hijo, req.query.tramo));
});

// GET /api/familia/mensajes → mensajes del colegio para mis hijos (a su familia o a toda su aula)
router.get('/familia/mensajes', async (req, res) => {
  const { rows } = await query(
    `SELECT DISTINCT ON (ms.id) ms.id, ms.asunto, ms.cuerpo, ms.creado_en AS "creadoEn", u.nombre AS autor,
            a.nombre AS aula, a.nivel, e.nombres AS "paraHijo", hijo.nombres AS hijo,
            EXISTS (SELECT 1 FROM mensajes_leidos l WHERE l.mensaje_id = ms.id AND l.usuario_id = $1) AS leido
       FROM vinculos_familia v
       JOIN estudiantes hijo ON hijo.id = v.estudiante_id
       JOIN matriculas m ON m.estudiante_id = v.estudiante_id
       JOIN mensajes ms ON ms.aula_id = m.aula_id AND (ms.estudiante_id IS NULL OR ms.estudiante_id = v.estudiante_id)
       JOIN aulas a ON a.id = ms.aula_id
       LEFT JOIN estudiantes e ON e.id = ms.estudiante_id
       LEFT JOIN usuarios u ON u.id = ms.autor_id
      WHERE v.apoderado_id = $1
      ORDER BY ms.id DESC
      LIMIT 100`,
    [req.usuario.id],
  );
  rows.sort((a, b) => new Date(b.creadoEn) - new Date(a.creadoEn));
  res.json(rows);
});

// POST /api/familia/mensajes/:id/leido → el tutor ve quién ya lo leyó
router.post('/familia/mensajes/:id/leido', async (req, res) => {
  const id = idParam(req);
  const { rows } = await query(
    `SELECT 1 FROM mensajes ms
       JOIN matriculas m ON m.aula_id = ms.aula_id
       JOIN vinculos_familia v ON v.estudiante_id = m.estudiante_id AND v.apoderado_id = $2
      WHERE ms.id = $1 AND (ms.estudiante_id IS NULL OR ms.estudiante_id = m.estudiante_id) LIMIT 1`,
    [id, req.usuario.id],
  );
  if (!rows[0]) throw new HttpError(404, 'Mensaje no encontrado');
  await query('INSERT INTO mensajes_leidos (mensaje_id, usuario_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, req.usuario.id]);
  res.json({ ok: true });
});

export default router;
