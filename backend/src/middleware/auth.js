import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { HttpError, noEncontrado } from '../errors.js';
import { query } from '../db.js';
import { hoyLima } from '../services/anio.js';

export function firmarToken(usuario) {
  return jwt.sign({ sub: String(usuario.id), rol: usuario.rol, nombre: usuario.nombre }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

/**
 * Protege una ruta: exige el header "Authorization: Bearer <token>",
 * verifica la firma y la fecha de vencimiento, y deja el usuario en req.usuario.
 */
export async function requiereAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [tipo, token] = header.split(' ');
  if (tipo !== 'Bearer' || !token) {
    return next(new HttpError(401, 'Falta el token de acceso'));
  }
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch (err) {
    const mensaje = err.name === 'TokenExpiredError' ? 'La sesión expiró, vuelve a iniciar sesión' : 'Token inválido';
    return next(new HttpError(401, mensaje));
  }
  // El rol, el nivel y si la cuenta sigue activa se leen de la base en cada petición:
  // así desactivar una cuenta o cambiarle el rol corta su acceso al instante (no al vencer el token).
  try {
    const { rows } = await query(
      'SELECT id, nombre, rol, nivel, activo, debe_cambiar_password FROM usuarios WHERE id = $1',
      [Number(payload.sub)],
    );
    const u = rows[0];
    if (!u) return next(new HttpError(401, 'El usuario ya no existe'));
    if (!u.activo) return next(new HttpError(401, 'Tu cuenta fue desactivada'));
    req.usuario = { id: u.id, rol: u.rol, nombre: u.nombre, nivel: u.nivel, debeCambiarPassword: u.debe_cambiar_password };
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Con una contraseña temporal (cuenta nueva o restablecida) solo se puede cambiarla: el resto de la API responde 403
 * hasta que la persona elija la suya (HU-34). Las rutas de /auth van antes y no pasan por aquí.
 */
export function exigirClaveDefinitiva(req, res, next) {
  if (req.usuario?.debeCambiarPassword) {
    return next(new HttpError(403, 'Debes cambiar tu contraseña temporal antes de continuar', { codigo: 'CAMBIAR_PASSWORD' }));
  }
  next();
}

/** Dirección o subdirección: ven el panel del colegio (la subdirección, solo su nivel). */
export const esDireccion = (u) => u?.rol === 'DIRECTOR' || u?.rol === 'SUBDIRECTOR';

/** Nivel al que se limita lo que ve el usuario: null = todo el colegio. */
export const nivelDeAcceso = (u) => (u.rol === 'SUBDIRECTOR' ? u.nivel : null);

/** ¿La dirección (o la subdirección de ese nivel) puede ver un aula de este nivel? */
export const veNivel = (u, nivel) => u.rol === 'DIRECTOR' || (u.rol === 'SUBDIRECTOR' && u.nivel === nivel);

/** Deja pasar solo a los roles indicados. */
export const requiereRol =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.usuario?.rol) ? next() : next(new HttpError(403, 'Tu rol no tiene acceso a esta sección'));

/**
 * Datos de la sesión: el usuario y lo que tiene a cargo en el año activo
 * (si es tutor de alguna aula y si dicta cursos). El menú del front se arma con esto.
 */
export async function datosSesion(usuarioId) {
  const { rows } = await query(
    `SELECT u.id, u.nombre, u.email, u.dni, u.rol, u.nivel, u.activo, u.debe_cambiar_password AS "debeCambiarPassword",
            EXISTS (SELECT 1 FROM aulas a JOIN anios_escolares an ON an.id = a.anio_id
                     WHERE a.tutor_id = u.id AND an.estado = 'ACTIVO') AS "esTutor",
            EXISTS (SELECT 1 FROM asignaciones asg JOIN aulas a ON a.id = asg.aula_id
                      JOIN anios_escolares an ON an.id = a.anio_id
                     WHERE asg.docente_id = u.id AND an.estado = 'ACTIVO') AS "dictaCursos",
            CASE WHEN u.rol IN ('DIRECTOR', 'SUBDIRECTOR')
                 THEN (SELECT count(*)::int FROM correcciones co JOIN pruebas p ON p.id = co.prueba_id JOIN aulas a ON a.id = p.aula_id
                        WHERE co.estado = 'PENDIENTE' AND (u.nivel IS NULL OR a.nivel = u.nivel)) END AS "correccionesPendientes",
            (SELECT count(*)::int FROM observaciones o JOIN aulas a ON a.id = o.aula_id JOIN anios_escolares an ON an.id = a.anio_id
              WHERE a.tutor_id = u.id AND an.estado = 'ACTIVO' AND o.leida_en IS NULL) AS "observacionesSinLeer"
       FROM usuarios u WHERE u.id = $1`,
    [usuarioId],
  );
  // "hoy" del sistema (con FECHA_DEMO, el de la demo): el front lo usa para la fecha que muestra
  return rows[0] ? { ...rows[0], hoy: hoyLima() } : null;
}

const SQL_AULA = `
  SELECT a.id, a.nombre, a.nivel, a.grado, a.seccion, a.tutor_id, a.anio_id,
         an.anio, an.estado AS anio_estado
    FROM aulas a JOIN anios_escolares an ON an.id = a.anio_id`;

/**
 * Verifica que el aula exista y que el usuario pueda gestionarla:
 * el tutor solo su aula; la dirección, todas; la subdirección, las de su nivel. Los demás no.
 */
export async function obtenerAulaPermitida(aulaId, usuario) {
  const { rows } = await query(`${SQL_AULA} WHERE a.id = $1`, [aulaId]);
  const aula = rows[0];
  if (!aula) throw new HttpError(404, 'Aula no encontrada');
  if (!veNivel(usuario, aula.nivel) && aula.tutor_id !== usuario.id) {
    throw new HttpError(403, 'No tienes acceso a esta aula');
  }
  return aula;
}

/** Aula en la que estuvo matriculado un estudiante en el año del periodo indicado, con permiso del usuario. */
export async function aulaDeEstudiante(estudianteId, periodoId, usuario) {
  const { rows } = await query(
    `SELECT m.aula_id FROM matriculas m JOIN periodos p ON p.anio_id = m.anio_id
      WHERE m.estudiante_id = $1 AND p.id = $2`,
    [estudianteId, periodoId],
  );
  if (!rows[0]) throw noEncontrado('Estudiante en ese año');
  return obtenerAulaPermitida(rows[0].aula_id, usuario);
}

/**
 * Permiso sobre las pruebas de un curso en un aula.
 * Editar: el profesor asignado o la dirección. Ver: además, el tutor del aula y la subdirección del nivel.
 */
export async function obtenerCursoAulaPermitido(aulaId, cursoId, usuario, { editar = false } = {}) {
  const { rows } = await query(
    `SELECT a.id AS aula_id, a.nombre AS aula, a.nivel, a.grado, a.tutor_id, a.anio_id, an.estado AS anio_estado,
            c.id AS curso_id, c.nombre AS curso, c.priorizado, asg.docente_id, u.nombre AS docente
       FROM aulas a
       JOIN anios_escolares an ON an.id = a.anio_id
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
  const permitido = editar ? esDocente || esDirector : esDocente || esTutor || veNivel(usuario, info.nivel);
  if (!permitido) {
    throw new HttpError(403, editar ? 'Solo el profesor del curso puede registrar sus pruebas' : 'No tienes acceso a este curso');
  }
  return info;
}
