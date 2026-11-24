import { Router } from 'express';
import { query, transaccion } from '../db.js';
import { HttpError, noEncontrado } from '../errors.js';
import { obtenerAulaPermitida } from '../middleware/auth.js';
import { idParam, registroCrearSchema, registroDatosSchema } from '../validacion.js';

const router = Router();

/** Todos los cursos deben existir y ser del mismo nivel que el aula. */
async function validarCursos(client, notas, nivel) {
  const ids = notas.map((n) => n.cursoId);
  const { rows } = await client.query('SELECT id FROM cursos WHERE id = ANY($1::int[]) AND nivel = $2', [ids, nivel]);
  if (rows.length !== ids.length) throw new HttpError(400, 'Hay un curso que no existe o no corresponde al nivel del aula');
}

async function guardarNotas(client, registroId, notas) {
  await client.query('DELETE FROM notas WHERE registro_id = $1', [registroId]);
  for (const n of notas) {
    await client.query('INSERT INTO notas (registro_id, curso_id, nota) VALUES ($1, $2, $3)', [
      registroId,
      n.cursoId,
      n.nota,
    ]);
  }
}

async function leerRegistro(client, id) {
  const { rows } = await client.query(
    `SELECT r.*, e.aula_id,
            COALESCE(json_agg(json_build_object('cursoId', n.curso_id, 'nota', n.nota) ORDER BY n.curso_id)
                     FILTER (WHERE n.id IS NOT NULL), '[]') AS notas
       FROM registros_mensuales r
       JOIN estudiantes e ON e.id = r.estudiante_id
       LEFT JOIN notas n ON n.registro_id = r.id
      WHERE r.id = $1
      GROUP BY r.id, e.aula_id`,
    [id],
  );
  return rows[0] ?? null;
}

async function registroPermitido(id, usuario) {
  const registro = await leerRegistro({ query }, id);
  if (!registro) throw noEncontrado('Registro');
  const aula = await obtenerAulaPermitida(registro.aula_id, usuario);
  return { registro, aula };
}

// GET /api/registros/:id
router.get('/:id', async (req, res) => {
  const { registro } = await registroPermitido(idParam(req), req.usuario);
  res.json(registro);
});

// POST /api/registros → crea el registro del mes de un estudiante, con sus notas
router.post('/', async (req, res) => {
  const d = registroCrearSchema.parse(req.body);
  const { rows } = await query('SELECT aula_id FROM estudiantes WHERE id = $1', [d.estudianteId]);
  if (!rows[0]) throw noEncontrado('Estudiante');
  const aula = await obtenerAulaPermitida(rows[0].aula_id, req.usuario);

  const registro = await transaccion(async (client) => {
    await validarCursos(client, d.notas, aula.nivel);
    const { rows: creados } = await client.query(
      `INSERT INTO registros_mensuales
         (estudiante_id, periodo_id, asistencia_pct, puntualidad_pct, tareas_pct, lectura_pct,
          conv_participacion, conv_respeto, conv_equipo)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [d.estudianteId, d.periodoId, d.asistenciaPct, d.puntualidadPct, d.tareasPct, d.lecturaPct,
        d.convParticipacion, d.convRespeto, d.convEquipo],
    );
    await guardarNotas(client, creados[0].id, d.notas);
    return leerRegistro(client, creados[0].id);
  });
  req.log.info({ registroId: registro.id, estudianteId: d.estudianteId }, 'Registro mensual creado');
  res.status(201).json(registro);
});

// PUT /api/registros/:id → corrige hábitos, convivencia y notas
router.put('/:id', async (req, res) => {
  const id = idParam(req);
  const { aula } = await registroPermitido(id, req.usuario);
  const d = registroDatosSchema.parse(req.body);

  const registro = await transaccion(async (client) => {
    await validarCursos(client, d.notas, aula.nivel);
    await client.query(
      `UPDATE registros_mensuales
          SET asistencia_pct = $1, puntualidad_pct = $2, tareas_pct = $3, lectura_pct = $4,
              conv_participacion = $5, conv_respeto = $6, conv_equipo = $7, actualizado_en = now()
        WHERE id = $8`,
      [d.asistenciaPct, d.puntualidadPct, d.tareasPct, d.lecturaPct,
        d.convParticipacion, d.convRespeto, d.convEquipo, id],
    );
    await guardarNotas(client, id, d.notas);
    return leerRegistro(client, id);
  });
  req.log.info({ registroId: id }, 'Registro mensual actualizado');
  res.json(registro);
});

// DELETE /api/registros/:id
router.delete('/:id', async (req, res) => {
  const id = idParam(req);
  await registroPermitido(id, req.usuario);
  await query('DELETE FROM registros_mensuales WHERE id = $1', [id]);
  req.log.info({ registroId: id }, 'Registro mensual eliminado');
  res.status(204).end();
});

export default router;
