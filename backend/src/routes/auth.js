import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../db.js';
import { HttpError } from '../errors.js';
import { firmarToken, requiereAuth } from '../middleware/auth.js';

const router = Router();

const loginSchema = z.object({
  email: z.email('Correo inválido').trim().toLowerCase(),
  password: z.string().min(1, 'Ingresa tu contraseña'),
});

// POST /api/auth/login → devuelve el token JWT
router.post('/login', async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const { rows } = await query(
    'SELECT id, nombre, email, rol, password_hash FROM usuarios WHERE email = $1',
    [email],
  );
  const usuario = rows[0];
  // Mismo mensaje si falla el correo o la contraseña, para no revelar qué cuentas existen.
  if (!usuario || !(await bcrypt.compare(password, usuario.password_hash))) {
    req.log.warn({ email }, 'Intento de login fallido');
    throw new HttpError(401, 'Correo o contraseña incorrectos');
  }
  const { password_hash, ...datos } = usuario;
  req.log.info({ usuarioId: usuario.id }, 'Login correcto');
  res.json({ token: firmarToken(usuario), usuario: datos });
});

// GET /api/auth/me → valida el token y devuelve el usuario actual
router.get('/me', requiereAuth, async (req, res) => {
  const { rows } = await query('SELECT id, nombre, email, rol FROM usuarios WHERE id = $1', [req.usuario.id]);
  if (!rows[0]) throw new HttpError(401, 'El usuario ya no existe');
  res.json(rows[0]);
});

export default router;
