// Cierre mensual automático (HU-31): al terminar cada mes se guarda la foto del ranking de cada aula.
// Lo dispara el cron diario de Vercel (GET /api/cron/cierre-mensual) o la dirección a mano.
import { query } from '../db.js';
import { anioActivo, hoyLima } from './anio.js';
import { rankingDelMes } from './datosAula.js';
import { mesesPorCerrar } from './automatizacion.js';

/** Qué falta cerrar en el año activo (meses terminados con aulas sin foto). */
export async function pendientesDeCierre(hoy = hoyLima()) {
  const anio = await anioActivo();
  if (!anio) return { anio: null, pendientes: [] };
  const [{ rows: periodos }, { rows: aulas }, { rows: cerrados }] = await Promise.all([
    query('SELECT id, anio, mes FROM periodos WHERE anio_id = $1', [anio.id]),
    query('SELECT id, nivel FROM aulas WHERE anio_id = $1 ORDER BY id', [anio.id]),
    query('SELECT c.aula_id, c.periodo_id FROM cierres_mes c JOIN aulas a ON a.id = c.aula_id WHERE a.anio_id = $1', [anio.id]),
  ]);
  const hechos = new Set(cerrados.map((c) => `${c.aula_id}-${c.periodo_id}`));
  return { anio, aulas, pendientes: mesesPorCerrar(periodos, aulas.map((a) => a.id), hechos, hoy) };
}

/**
 * Cierra los meses terminados que falten (en orden, para que la mejora compare con el mes anterior ya cerrado).
 * Es seguro repetirlo: lo ya cerrado no se toca.
 */
export async function cerrarMesesPendientes({ automatico = true, usuarioId = null, hoy = hoyLima() } = {}) {
  const { aulas, pendientes } = await pendientesDeCierre(hoy);
  const cerrados = [];
  for (const { periodo, aulaIds } of pendientes) {
    for (const aulaId of aulaIds) {
      const aula = aulas.find((a) => a.id === aulaId);
      const { resultado } = await rankingDelMes(aula, periodo, { calcular: true });
      const { rowCount } = await query(
        `INSERT INTO cierres_mes (aula_id, periodo_id, resultado, automatico, cerrado_por)
         VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
        [aulaId, periodo.id, JSON.stringify(resultado), automatico, usuarioId],
      );
      if (rowCount) cerrados.push({ aulaId, periodoId: periodo.id });
    }
  }
  return { cerrados: cerrados.length, meses: [...new Set(cerrados.map((c) => c.periodoId))] };
}
