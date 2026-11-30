import { Router } from 'express';
import { query } from '../db.js';
import { HttpError, noEncontrado } from '../errors.js';
import { idParam } from '../validacion.js';
import { generarPassword, hashPassword } from '../services/cuentas.js';

// Pedidos de "olvidé mi contraseña" (HU-34). Sin correo de por medio: alguien del colegio crea una contraseña
// temporal y se la entrega en persona. La persona debe cambiarla al entrar.
//   Dirección: todos. Subdirección: estudiantes y familias de su nivel. Tutor: estudiantes y familias de su aula.
const router = Router();

// Aulas del año activo con las que se relaciona cada cuenta: la suya (estudiante) o las de sus hijos (apoderado)
const SQL_SOLICITUDES = `
  SELECT s.id, s.estado, s.creada_en AS "creadaEn", s.atendida_en AS "atendidaEn", at.nombre AS "atendidaPor",
         u.id AS "usuarioId", u.nombre, u.email, u.dni, u.rol,
         coalesce(json_agg(DISTINCT jsonb_build_object('aula', a.nombre, 'nivel', a.nivel, 'tutorId', a.tutor_id))
                  FILTER (WHERE a.id IS NOT NULL), '[]') AS aulas
    FROM solicitudes_clave s
    JOIN usuarios u ON u.id = s.usuario_id
    LEFT JOIN usuarios at ON at.id = s.atendida_por
    LEFT JOIN estudiantes e ON (u.rol = 'ESTUDIANTE' AND e.usuario_id = u.id)
         OR (u.rol = 'APODERADO' AND e.id IN (SELECT v.estudiante_id FROM vinculos_familia v WHERE v.apoderado_id = u.id))
    LEFT JOIN matriculas m ON m.estudiante_id = e.id
    LEFT JOIN anios_escolares an ON an.id = m.anio_id AND an.estado = 'ACTIVO'
    LEFT JOIN aulas a ON a.id = m.aula_id AND an.id IS NOT NULL`;

/** ¿Este usuario puede atender el pedido? */
export function puedeAtender(usuario, s) {
  if (usuario.rol === 'DIRECTOR') return true;
  if (!['ESTUDIANTE', 'APODERADO'].includes(s.rol)) return false;
  if (usuario.rol === 'SUBDIRECTOR') return s.aulas.some((a) => a.nivel === usuario.nivel);
  return s.aulas.some((a) => a.tutorId === usuario.id);
}

/** Pedidos pendientes que el usuario puede atender. */
export async function solicitudesVisibles(usuario) {
  const { rows } = await query(`${SQL_SOLICITUDES} WHERE s.estado = 'PENDIENTE' GROUP BY s.id, u.id, at.nombre ORDER BY s.creada_en`);
  return rows.filter((s) => puedeAtender(usuario, s));
}

// GET /api/solicitudes-clave → pedidos pendientes que me tocan atender
router.get('/', async (req, res) => {
  res.json(await solicitudesVisibles(req.usuario));
});

async function solicitudPermitida(req) {
  const { rows } = await query(`${SQL_SOLICITUDES} WHERE s.id = $1 GROUP BY s.id, u.id, at.nombre`, [idParam(req)]);
  const s = rows[0];
  if (!s) throw noEncontrado('Pedido');
  if (!puedeAtender(req.usuario, s)) throw new HttpError(403, 'Este pedido lo atiende la dirección');
  if (s.estado !== 'PENDIENTE') throw new HttpError(409, 'El pedido ya fue atendido');
  return s;
}

// POST /api/solicitudes-clave/:id/atender → nueva contraseña temporal (se muestra una sola vez)
router.post('/:id/atender', async (req, res) => {
  const s = await solicitudPermitida(req);
  const password = generarPassword();
  await query('UPDATE usuarios SET password_hash = $1, debe_cambiar_password = true WHERE id = $2', [await hashPassword(password), s.usuarioId]);
  await query("UPDATE solicitudes_clave SET estado = 'ATENDIDA', atendida_por = $1, atendida_en = now() WHERE id = $2", [req.usuario.id, s.id]);
  req.log.info({ solicitudId: s.id, usuarioId: s.usuarioId }, 'Contraseña temporal entregada por pedido');
  res.json({ nombre: s.nombre, email: s.email ?? `DNI ${s.dni}`, password });
});

// POST /api/solicitudes-clave/:id/descartar → por ejemplo, si no fue la persona quien lo pidió
router.post('/:id/descartar', async (req, res) => {
  const s = await solicitudPermitida(req);
  await query("UPDATE solicitudes_clave SET estado = 'DESCARTADA', atendida_por = $1, atendida_en = now() WHERE id = $2", [req.usuario.id, s.id]);
  res.json({ ok: true });
});

export default router;
