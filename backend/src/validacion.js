import { z } from 'zod';

export const idSchema = z.coerce.number().int().positive();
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
  notas: z
    .array(
      z.object({
        cursoId: idSchema,
        nota: z.coerce.number().int().min(0, 'La nota mínima es 0').max(20, 'La nota máxima es 20'),
      }),
    )
    .min(1, 'Registra al menos una nota')
    .refine((ns) => new Set(ns.map((n) => n.cursoId)).size === ns.length, 'Hay cursos repetidos'),
});

export const registroCrearSchema = registroDatosSchema.extend({
  estudianteId: idSchema,
  periodoId: idSchema,
});
