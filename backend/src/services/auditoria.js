// Auditoría de notas (HU-25): cada nota que se pone, cambia o quita queda anotada con quién y cuándo.
// Se llama dentro de la misma transacción que guarda la nota: si falla una, no se guarda ninguna.
import { diferenciasNotas } from './seguimiento.js';

/** Notas actuales de una evaluación: Map estudianteId → nota. Bloquea las filas hasta terminar la transacción. */
export async function notasActuales(client, pruebaId, estudianteIds = null) {
  const { rows } = await client.query(
    `SELECT estudiante_id, nota FROM notas_prueba
      WHERE prueba_id = $1 AND ($2::int[] IS NULL OR estudiante_id = ANY($2::int[])) FOR UPDATE`,
    [pruebaId, estudianteIds],
  );
  return new Map(rows.map((r) => [r.estudiante_id, r.nota]));
}

/**
 * Anota los cambios de notas de una evaluación.
 * @param {object} prueba fila de pruebas (id, aula_id, curso_id, fecha, tema)
 * @param {Array<{estudianteId:number, anterior:number|null, nueva:number|null}>} cambios
 */
export async function registrarCambios(client, prueba, cambios, { usuarioId, origen = 'REGISTRO', correccionId = null }) {
  if (!cambios.length) return 0;
  await client.query(
    `INSERT INTO auditoria_notas (prueba_id, aula_id, curso_id, estudiante_id, fecha_evaluacion, tema,
                                  nota_anterior, nota_nueva, origen, correccion_id, usuario_id)
     SELECT $1, $2, $3, est, $4, $5, ant, nue, $6, $7, $8
       FROM unnest($9::int[], $10::int[], $11::int[]) AS t(est, ant, nue)`,
    [
      prueba.id, prueba.aula_id, prueba.curso_id, prueba.fecha, prueba.tema, origen, correccionId, usuarioId,
      cambios.map((c) => c.estudianteId), cambios.map((c) => c.anterior), cambios.map((c) => c.nueva),
    ],
  );
  return cambios.length;
}

/** Compara, guarda en la auditoría y devuelve los cambios. */
export async function auditarNotas(client, prueba, antes, despues, opciones) {
  const cambios = diferenciasNotas(antes, despues);
  await registrarCambios(client, prueba, cambios, opciones);
  return cambios;
}
