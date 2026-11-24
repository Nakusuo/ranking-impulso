import { z } from 'zod';

export const idSchema = z.coerce.number({ error: 'Debe ser un número' }).int('Debe ser un número entero').positive('Identificador inválido');
export const idParam = (req, nombre = 'id') => idSchema.parse(req.params[nombre]);

const porcentaje = z.coerce.number().int().min(0, 'Mínimo 0').max(100, 'Máximo 100');
const rubrica = z.coerce.number().int().min(1, 'Mínimo 1').max(4, 'Máximo 4');

export const estudianteSchema = z.object({
  nombres: z.string().trim().min(2, 'Mínimo 2 letras').max(80),
  apellidos: z.string().trim().min(2, 'Mínimo 2 letras').max(80),
  codigo: z.string().trim().min(3, 'Mínimo 3 caracteres').max(20),
  aulaId: idSchema,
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

export const pruebaDatosSchema = z.object({
  semana: z.coerce.number().int().min(1, 'Semana de 1 a 5').max(5, 'Semana de 1 a 5'),
  fecha: z.iso.date('Fecha inválida'),
  tema: z.string().trim().min(3, 'Mínimo 3 caracteres').max(120),
  notas: z
    .array(z.object({ estudianteId: idSchema, nota: notaSchema }))
    .refine((ns) => new Set(ns.map((n) => n.estudianteId)).size === ns.length, 'Hay estudiantes repetidos'),
});

export const pruebaCrearSchema = pruebaDatosSchema.extend({
  aulaId: idSchema,
  cursoId: idSchema,
  periodoId: idSchema,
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
