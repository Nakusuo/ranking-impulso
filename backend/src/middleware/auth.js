import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { HttpError } from '../errors.js';
import { query } from '../db.js';

export function firmarToken(usuario) {
  return jwt.sign({ sub: String(usuario.id), rol: usuario.rol, nombre: usuario.nombre }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

/**
 * Protege una ruta: exige el header "Authorization: Bearer <token>",
 * verifica la firma y la fecha de vencimiento, y deja el usuario en req.usuario.
 */
export function requiereAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [tipo, token] = header.split(' ');
  if (tipo !== 'Bearer' || !token) {
    return next(new HttpError(401, 'Falta el token de acceso'));
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.usuario = { id: Number(payload.sub), rol: payload.rol, nombre: payload.nombre };
    next();
  } catch (err) {
    const mensaje = err.name === 'TokenExpiredError' ? 'La sesión expiró, vuelve a iniciar sesión' : 'Token inválido';
    next(new HttpError(401, mensaje));
  }
}

/**
 * Verifica que el aula exista y que el usuario pueda verla:
 * el tutor solo sus aulas; el director, todas.
 */
export async function obtenerAulaPermitida(aulaId, usuario) {
  const { rows } = await query('SELECT id, nombre, nivel, grado, tutor_id FROM aulas WHERE id = $1', [aulaId]);
  const aula = rows[0];
  if (!aula) throw new HttpError(404, 'Aula no encontrada');
  if (usuario.rol !== 'DIRECTOR' && aula.tutor_id !== usuario.id) {
    throw new HttpError(403, 'No tienes acceso a esta aula');
  }
  return aula;
}
