import { Router } from 'express';
import { query } from '../db.js';
import { noEncontrado } from '../errors.js';
import { obtenerAulaPermitida } from '../middleware/auth.js';
import { estudianteSchema, idParam } from '../validacion.js';

const router = Router();

const COLUMNAS = 'id, nombres, apellidos, codigo, aula_id AS "aulaId"';

async function estudiantePermitido(id, usuario) {
  const { rows } = await query(`SELECT ${COLUMNAS} FROM estudiantes WHERE id = $1`, [id]);
  if (!rows[0]) throw noEncontrado('Estudiante');
  await obtenerAulaPermitida(rows[0].aulaId, usuario);
  return rows[0];
}

// GET /api/estudiantes/:id
router.get('/:id', async (req, res) => {
  res.json(await estudiantePermitido(idParam(req), req.usuario));
});

// POST /api/estudiantes
router.post('/', async (req, res) => {
  const datos = estudianteSchema.parse(req.body);
  await obtenerAulaPermitida(datos.aulaId, req.usuario);
  const { rows } = await query(
    `INSERT INTO estudiantes (nombres, apellidos, codigo, aula_id) VALUES ($1, $2, $3, $4) RETURNING ${COLUMNAS}`,
    [datos.nombres, datos.apellidos, datos.codigo, datos.aulaId],
  );
  req.log.info({ estudianteId: rows[0].id }, 'Estudiante creado');
  res.status(201).json(rows[0]);
});

// PUT /api/estudiantes/:id
router.put('/:id', async (req, res) => {
  const id = idParam(req);
  await estudiantePermitido(id, req.usuario);
  const datos = estudianteSchema.parse(req.body);
  await obtenerAulaPermitida(datos.aulaId, req.usuario); // si lo cambia de aula, también debe ser suya
  const { rows } = await query(
    `UPDATE estudiantes SET nombres = $1, apellidos = $2, codigo = $3, aula_id = $4 WHERE id = $5 RETURNING ${COLUMNAS}`,
    [datos.nombres, datos.apellidos, datos.codigo, datos.aulaId, id],
  );
  res.json(rows[0]);
});

// DELETE /api/estudiantes/:id (borra también sus registros mensuales)
router.delete('/:id', async (req, res) => {
  const id = idParam(req);
  await estudiantePermitido(id, req.usuario);
  // Borra al estudiante (y en cascada sus notas, registros, metas y beneficios) y su cuenta del portal
  const { rows } = await query('DELETE FROM estudiantes WHERE id = $1 RETURNING usuario_id', [id]);
  if (rows[0]?.usuario_id) await query('DELETE FROM usuarios WHERE id = $1', [rows[0].usuario_id]);
  req.log.info({ estudianteId: id }, 'Estudiante eliminado');
  res.status(204).end();
});

export default router;
