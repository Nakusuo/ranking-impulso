import { Router } from 'express';
import { query } from '../db.js';
import { noEncontrado } from '../errors.js';
import { aulaDeEstudiante } from '../middleware/auth.js';
import { idParam, registroCrearSchema, registroDatosSchema } from '../validacion.js';
import { exigirAnioAbierto } from '../services/anio.js';

// Hábitos y convivencia del mes (los registra el tutor). Las notas salen de las pruebas semanales.
const router = Router();

async function registroPermitido(id, usuario) {
  const { rows } = await query('SELECT * FROM registros_mensuales WHERE id = $1', [id]);
  if (!rows[0]) throw noEncontrado('Registro');
  const aula = await aulaDeEstudiante(rows[0].estudiante_id, rows[0].periodo_id, usuario);
  return { ...rows[0], aula };
}

// GET /api/registros/:id
router.get('/:id', async (req, res) => {
  const { aula, ...registro } = await registroPermitido(idParam(req), req.usuario);
  res.json({ ...registro, aula_id: aula.id });
});

// POST /api/registros
router.post('/', async (req, res) => {
  const d = registroCrearSchema.parse(req.body);
  const aula = await aulaDeEstudiante(d.estudianteId, d.periodoId, req.usuario);
  exigirAnioAbierto(aula.anio_estado);
  const { rows: creados } = await query(
    `INSERT INTO registros_mensuales
       (estudiante_id, periodo_id, asistencia_pct, puntualidad_pct, tareas_pct, lectura_pct,
        conv_participacion, conv_respeto, conv_equipo)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
    [d.estudianteId, d.periodoId, d.asistenciaPct, d.puntualidadPct, d.tareasPct, d.lecturaPct,
      d.convParticipacion, d.convRespeto, d.convEquipo],
  );
  req.log.info({ registroId: creados[0].id, estudianteId: d.estudianteId }, 'Registro mensual creado');
  res.status(201).json(creados[0]);
});

// PUT /api/registros/:id
router.put('/:id', async (req, res) => {
  const id = idParam(req);
  const { aula } = await registroPermitido(id, req.usuario);
  exigirAnioAbierto(aula.anio_estado);
  const d = registroDatosSchema.parse(req.body);
  const { rows } = await query(
    `UPDATE registros_mensuales
        SET asistencia_pct = $1, puntualidad_pct = $2, tareas_pct = $3, lectura_pct = $4,
            conv_participacion = $5, conv_respeto = $6, conv_equipo = $7, actualizado_en = now()
      WHERE id = $8 RETURNING *`,
    [d.asistenciaPct, d.puntualidadPct, d.tareasPct, d.lecturaPct, d.convParticipacion, d.convRespeto, d.convEquipo, id],
  );
  req.log.info({ registroId: id }, 'Registro mensual actualizado');
  res.json(rows[0]);
});

// DELETE /api/registros/:id
router.delete('/:id', async (req, res) => {
  const id = idParam(req);
  const { aula } = await registroPermitido(id, req.usuario);
  exigirAnioAbierto(aula.anio_estado);
  await query('DELETE FROM registros_mensuales WHERE id = $1', [id]);
  req.log.info({ registroId: id }, 'Registro mensual eliminado');
  res.status(204).end();
});

export default router;
