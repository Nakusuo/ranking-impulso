import { ZodError } from 'zod';
import { logger } from './logger.js';

export class HttpError extends Error {
  constructor(status, mensaje, detalles) {
    super(mensaje);
    this.status = status;
    this.detalles = detalles;
  }
}

export const noEncontrado = (que = 'Recurso') => new HttpError(404, `${que} no encontrado`);

// Convierte cualquier error en una respuesta JSON clara para el front.
// eslint-disable-next-line no-unused-vars
export function manejadorErrores(err, req, res, next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Datos inválidos',
      detalles: err.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
    });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, detalles: err.detalles });
  }
  // Errores de PostgreSQL más comunes
  if (err.code === '23505') {
    const mensajes = {
      estudiantes_codigo_key: 'Ya existe un estudiante con ese código',
      estudiantes_dni_key: 'Ya existe un estudiante con ese DNI',
      matriculas_estudiante_id_anio_id_key: 'El estudiante ya está matriculado en un aula de ese año',
      aulas_anio_id_nivel_grado_seccion_key: 'Ya existe esa aula (grado y sección) en el año',
      cursos_nombre_nivel_key: 'Ya existe un curso con ese nombre en el nivel',
      anios_escolares_anio_key: 'Ese año escolar ya existe',
      un_anio_activo: 'Ya hay un año escolar activo',
      un_correccion_pendiente: 'Ya hay un pedido de corrección pendiente para esa nota',
      tipos_evaluacion_nombre_key: 'Ya existe un tipo de evaluación con ese nombre',
      registros_mensuales_estudiante_id_periodo_id_key: 'Este estudiante ya tiene un registro en ese mes',
      usuarios_email_key: 'Ya existe un usuario con ese correo',
      usuarios_dni_key: 'Ya existe una cuenta con ese DNI: búscala y vincúlale el hijo',
      vinculos_familia_pkey: 'Ese estudiante ya está vinculado a este apoderado',
      un_mentoria_activa: 'Ese estudiante ya tiene un mentor: termina esa mentoría antes de asignarle otra',
    };
    return res.status(409).json({ error: mensajes[err.constraint] || 'Ya existe un registro con esos datos' });
  }
  if (err.code === '23503') {
    return res.status(409).json({ error: 'El dato está relacionado con otro que no existe o que lo usa' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo de la petición no es JSON válido' });
  }

  (req.log || logger).error({ err }, 'Error no controlado');
  res.status(500).json({ error: 'Error interno del servidor' });
}
