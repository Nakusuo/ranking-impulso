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

/** Deja pasar solo a los roles indicados. */
export const requiereRol =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.usuario?.rol) ? next() : next(new HttpError(403, 'Tu rol no tiene acceso a esta sección'));

/**
 * Verifica que el aula exista y que el usuario pueda gestionarla:
 * el tutor solo sus aulas; el director, todas. Profesores y estudiantes no.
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

/**
 * Permiso sobre las pruebas de un curso en un aula.
 * Editar: el profesor asignado o la dirección. Ver: además, el tutor del aula.
 */
export async function obtenerCursoAulaPermitido(aulaId, cursoId, usuario, { editar = false } = {}) {
  const { rows } = await query(
    `SELECT a.id AS aula_id, a.nombre AS aula, a.nivel, a.grado, a.tutor_id,
            c.id AS curso_id, c.nombre AS curso, c.priorizado, asg.docente_id, u.nombre AS docente
       FROM aulas a
       JOIN cursos c ON c.id = $2 AND c.nivel = a.nivel
       LEFT JOIN asignaciones asg ON asg.aula_id = a.id AND asg.curso_id = c.id
       LEFT JOIN usuarios u ON u.id = asg.docente_id
      WHERE a.id = $1`,
    [aulaId, cursoId],
  );
  const info = rows[0];
  if (!info) throw new HttpError(404, 'El curso no existe en esa aula');
  const esDocente = info.docente_id === usuario.id;
  const esDirector = usuario.rol === 'DIRECTOR';
  const esTutor = info.tutor_id === usuario.id;
  const permitido = editar ? esDocente || esDirector : esDocente || esDirector || esTutor;
  if (!permitido) {
    throw new HttpError(403, editar ? 'Solo el profesor del curso puede registrar sus pruebas' : 'No tienes acceso a este curso');
  }
  return info;
}
