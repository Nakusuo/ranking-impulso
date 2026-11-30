import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../db.js';
import { HttpError } from '../errors.js';
import { datosSesion, firmarToken, requiereAuth } from '../middleware/auth.js';
import { problemaPassword } from '../services/automatizacion.js';
import { hashPassword } from '../services/cuentas.js';

const router = Router();

// Se entra con el correo o con el DNI (muchos apoderados no tienen correo)
const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) || /^[0-9a-z]{8,12}$/.test(v), 'Escribe tu correo o tu DNI'),
  password: z.string().min(1, 'Ingresa tu contraseña'),
});

const sinActivo = ({ activo, ...resto }) => resto;

// POST /api/auth/login → devuelve el token JWT
router.post('/login', async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const columna = email.includes('@') ? 'email' : 'upper(dni)';
  const { rows } = await query(`SELECT id, nombre, rol, activo, password_hash FROM usuarios WHERE ${columna} = $1`, [
    email.includes('@') ? email : email.toUpperCase(),
  ]);
  const usuario = rows[0];
  // Mismo mensaje si falla el correo o la contraseña, para no revelar qué cuentas existen.
  if (!usuario || !(await bcrypt.compare(password, usuario.password_hash))) {
    req.log.warn({ email }, 'Intento de login fallido');
    throw new HttpError(401, 'Usuario o contraseña incorrectos');
  }
  if (!usuario.activo) {
    req.log.warn({ usuarioId: usuario.id }, 'Login de una cuenta desactivada');
    throw new HttpError(403, 'Tu cuenta está desactivada. Consulta con la dirección del colegio.');
  }
  req.log.info({ usuarioId: usuario.id }, 'Login correcto');
  res.json({ token: firmarToken(usuario), usuario: sinActivo(await datosSesion(usuario.id)) });
});

// GET /api/auth/me → valida el token y devuelve el usuario actual (requiereAuth ya revisó que siga activo)
router.get('/me', requiereAuth, async (req, res) => {
  res.json(sinActivo(await datosSesion(req.usuario.id)));
});

// POST /api/auth/cambiar-password { actual, nueva } → la persona elige su contraseña (obligatorio si era temporal)
const cambioSchema = z.object({
  actual: z.string().min(1, 'Escribe tu contraseña actual'),
  nueva: z.string().min(1, 'Escribe la contraseña nueva').max(72, 'Usa como máximo 72 caracteres'),
});
router.post('/cambiar-password', requiereAuth, async (req, res) => {
  const { actual, nueva } = cambioSchema.parse(req.body);
  const { rows } = await query('SELECT email, dni, nombre, password_hash FROM usuarios WHERE id = $1', [req.usuario.id]);
  const u = rows[0];
  if (!(await bcrypt.compare(actual, u.password_hash))) {
    throw new HttpError(400, 'La contraseña actual no es correcta', [{ campo: 'actual', mensaje: 'No es correcta' }]);
  }
  const problema = problemaPassword(nueva, { actual, email: u.email, dni: u.dni, nombre: u.nombre });
  if (problema) throw new HttpError(400, problema, [{ campo: 'nueva', mensaje: problema }]);
  await query('UPDATE usuarios SET password_hash = $1, debe_cambiar_password = false WHERE id = $2', [await hashPassword(nueva), req.usuario.id]);
  // Si había pedido recuperar su contraseña, ya no hace falta
  await query("UPDATE solicitudes_clave SET estado = 'DESCARTADA', atendida_en = now() WHERE usuario_id = $1 AND estado = 'PENDIENTE'", [req.usuario.id]);
  req.log.info({ usuarioId: req.usuario.id }, 'Contraseña cambiada por su dueño');
  res.json({ ok: true, usuario: sinActivo(await datosSesion(req.usuario.id)) });
});

/**
 * POST /api/auth/recuperar { usuario } (correo o DNI) → deja un pedido para que la dirección o el tutor le den
 * una contraseña temporal. Responde lo mismo exista o no la cuenta, para no revelar quién está registrado.
 */
const recuperarSchema = z.object({ usuario: z.string().trim().toLowerCase().min(3, 'Escribe tu correo o tu DNI').max(160) });
router.post('/recuperar', async (req, res) => {
  const { usuario } = recuperarSchema.parse(req.body);
  const porCorreo = usuario.includes('@');
  const { rows } = await query(`SELECT id, activo FROM usuarios WHERE ${porCorreo ? 'email' : 'upper(dni)'} = $1`, [
    porCorreo ? usuario : usuario.toUpperCase(),
  ]);
  if (rows[0]?.activo) {
    const { rowCount } = await query('INSERT INTO solicitudes_clave (usuario_id) VALUES ($1) ON CONFLICT DO NOTHING', [rows[0].id]);
    req.log.info({ usuarioId: rows[0].id, nueva: rowCount > 0 }, 'Pedido de nueva contraseña');
  } else {
    req.log.warn('Pedido de nueva contraseña para una cuenta que no existe o está desactivada');
  }
  res.status(202).json({
    mensaje: 'Listo. Si la cuenta existe, la dirección del colegio (o tu tutor) te dará una contraseña temporal. Pídela en persona o por la agenda.',
  });
});

export default router;
