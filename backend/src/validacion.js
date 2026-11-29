import { z } from 'zod';

export const idSchema = z.coerce.number({ error: 'Debe ser un número' }).int('Debe ser un número entero').positive('Identificador inválido');
export const idParam = (req, nombre = 'id') => idSchema.parse(req.params[nombre]);

const porcentaje = z.coerce.number().int().min(0, 'Mínimo 0').max(100, 'Máximo 100');
const rubrica = z.coerce.number().int().min(1, 'Mínimo 1').max(4, 'Máximo 4');

const dniSchema = z
  .string()
  .trim()
  .regex(/^[0-9A-Za-z]{8,12}$/, 'DNI de 8 dígitos (o carné de extranjería de hasta 12)')
  .optional()
  .or(z.literal('').transform(() => undefined))
  .nullable();

export const datosEstudianteSchema = z.object({
  nombres: z.string().trim().min(2, 'Mínimo 2 letras').max(80),
  apellidos: z.string().trim().min(2, 'Mínimo 2 letras').max(80),
  codigo: z.string().trim().min(3, 'Mínimo 3 caracteres').max(20).regex(/^[0-9A-Za-z-]+$/, 'Solo letras, números y guiones'),
  dni: dniSchema,
});

export const estudianteSchema = datosEstudianteSchema.extend({ aulaId: idSchema });

export const importarEstudiantesSchema = z.object({
  aulaId: idSchema,
  estudiantes: z.array(datosEstudianteSchema).min(1, 'El archivo no tiene estudiantes').max(80, 'Máximo 80 estudiantes por aula'),
});

export const registroDatosSchema = z.object({
  asistenciaPct: porcentaje,
  puntualidadPct: porcentaje,
  tareasPct: porcentaje,
  lecturaPct: porcentaje,
  convParticipacion: rubrica,
  convRespeto: rubrica,
  convEquipo: rubrica,
});

export const registroCrearSchema = registroDatosSchema.extend({
  estudianteId: idSchema,
  periodoId: idSchema,
});

const notaSchema = z.coerce.number().int().min(0, 'La nota mínima es 0').max(20, 'La nota máxima es 20');

const notasSchema = z
  .array(z.object({ estudianteId: idSchema, nota: notaSchema }))
  .refine((ns) => new Set(ns.map((n) => n.estudianteId)).size === ns.length, 'Hay estudiantes repetidos');

// Una evaluación (prueba semanal, tarea, examen...). El mes y la semana salen de la fecha.
export const pruebaDatosSchema = z.object({
  tipoId: idSchema,
  fecha: z.iso.date('Fecha inválida'),
  tema: z.string().trim().min(3, 'Mínimo 3 caracteres').max(120),
  notas: notasSchema.optional(),
});

export const pruebaCrearSchema = pruebaDatosSchema.extend({
  aulaId: idSchema,
  cursoId: idSchema,
});

// Guardado celda por celda desde el registro tipo Excel: nota null = quitar la nota
export const notasCeldaSchema = z.object({
  notas: z
    .array(z.object({ estudianteId: idSchema, nota: notaSchema.nullable() }))
    .min(1)
    .max(80),
});

export const correccionSchema = z.object({
  pruebaId: idSchema,
  estudianteId: idSchema,
  notaNueva: notaSchema.nullable(),
  motivo: z.string().trim().min(10, 'Explica el motivo (mínimo 10 caracteres)').max(255),
});

export const asistenciaSchema = z.object({
  aulaId: idSchema,
  fecha: z.iso.date('Fecha inválida'),
  registros: z
    .array(z.object({ estudianteId: idSchema, estado: z.enum(['PRESENTE', 'TARDE', 'FALTA', 'JUSTIFICADA']) }))
    .min(1)
    .max(80),
});

export const decisionSchema = z.object({
  estudianteId: idSchema,
  periodoId: idSchema,
  codigo: z.string().min(3).max(40),
  estado: z.enum(['APROBADO', 'DESCARTADO', 'PROPUESTO']),
  motivo: z.string().trim().min(3).max(255),
});

export const metaSchema = z.object({
  descripcion: z.string().trim().min(5, 'Mínimo 5 caracteres').max(200),
  estado: z.enum(['EN_CURSO', 'LOGRADA', 'NO_LOGRADA']).optional(),
});

export const metaCrearSchema = metaSchema.extend({
  estudianteId: idSchema,
  periodoId: idSchema,
});
