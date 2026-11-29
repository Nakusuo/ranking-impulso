import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../db.js';
import { HttpError } from '../errors.js';
import { datosSesion, firmarToken, requiereAuth } from '../middleware/auth.js';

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

// GET /api/auth/me → valida el token y devuelve el usuario actual
router.get('/me', requiereAuth, async (req, res) => {
  const usuario = await datosSesion(req.usuario.id);
  if (!usuario) throw new HttpError(401, 'El usuario ya no existe');
  if (!usuario.activo) throw new HttpError(401, 'Tu cuenta fue desactivada');
  res.json(sinActivo(usuario));
});

export default router;
