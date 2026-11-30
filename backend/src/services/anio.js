// Consultas del año escolar y sus meses.
import { query } from '../db.js';
import { HttpError, noEncontrado } from '../errors.js';

const COLUMNAS_ANIO = 'id, anio, mes_inicio AS "mesInicio", mes_fin AS "mesFin", tipo_tramo AS "tipoTramo", estado';

/**
 * Fecha de hoy en Lima "AAAA-MM-DD" (el servidor de Vercel está en UTC).
 * Con FECHA_DEMO (por ejemplo 2026-11-29) el sistema se comporta como si hoy fuera ese día: sirve para presentar
 * los datos de prueba cualquier día sin que los cursos aparezcan atrasados ni se cierre noviembre a mitad de la demo.
 */
const FECHA_DEMO = /^\d{4}-\d{2}-\d{2}$/.test(process.env.FECHA_DEMO ?? '') ? process.env.FECHA_DEMO : null;
export const hoyLima = () => FECHA_DEMO ?? new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
export const esFechaDemo = () => FECHA_DEMO !== null;

/** El año escolar en curso (o null si todavía no se activó ninguno). */
export async function anioActivo() {
  const { rows } = await query(`SELECT ${COLUMNAS_ANIO} FROM anios_escolares WHERE estado = 'ACTIVO'`);
  return rows[0] ?? null;
}

export async function obtenerAnio(id) {
  const { rows } = await query(`SELECT ${COLUMNAS_ANIO} FROM anios_escolares WHERE id = $1`, [id]);
  if (!rows[0]) throw noEncontrado('Año escolar');
  return rows[0];
}

/** Año indicado en ?anio=ID, o el activo si no se indica. */
export async function anioDeConsulta(req) {
  if (req.query.anio) return obtenerAnio(Number(req.query.anio));
  return anioActivo();
}

/**
 * Meses de un año escolar, del más reciente al más antiguo.
 * Solo los que ya empezaron (los meses futuros no tienen datos todavía).
 * Si el año aún no empieza, devuelve el primer mes para poder prepararlo.
 */
export async function periodosDelAnio(anioId) {
  const { rows } = await query(
    `SELECT id, anio, mes, anio_id AS "anioId" FROM periodos
      WHERE anio_id = $1 AND make_date(anio, mes, 1) <= current_date
      ORDER BY anio DESC, mes DESC`,
    [anioId],
  );
  if (rows.length) return rows;
  const { rows: primero } = await query(
    'SELECT id, anio, mes, anio_id AS "anioId" FROM periodos WHERE anio_id = $1 ORDER BY mes LIMIT 1',
    [anioId],
  );
  return primero;
}

/** El mes en curso del año (o el último que ya empezó). */
export async function periodoActual(anioId) {
  if (!anioId) return null;
  return (await periodosDelAnio(anioId))[0] ?? null;
}

/** Un mes con el estado de su año. */
export async function obtenerPeriodo(id) {
  const { rows } = await query(
    `SELECT p.id, p.anio, p.mes, p.anio_id AS "anioId", a.estado AS "estadoAnio", a.mes_fin AS "mesFinAnio"
       FROM periodos p JOIN anios_escolares a ON a.id = p.anio_id WHERE p.id = $1`,
    [id],
  );
  if (!rows[0]) throw noEncontrado('Periodo');
  return rows[0];
}

/** ¿Es el último mes del año escolar? Ahí se proponen los beneficios anuales. */
export async function esCierreDelAnio(periodo) {
  const { rows } = await query(
    'SELECT a.mes_fin FROM periodos p JOIN anios_escolares a ON a.id = p.anio_id WHERE p.id = $1',
    [periodo.id],
  );
  return rows[0]?.mes_fin === periodo.mes;
}

/** Un año cerrado ya no se modifica: sus notas, hábitos y beneficios quedan como historial. */
export function exigirAnioAbierto(estado) {
  if (estado === 'CERRADO') throw new HttpError(409, 'El año escolar está cerrado: sus datos ya no se pueden modificar');
}

/** Bimestres o trimestres de un año, en orden. */
export async function tramosDelAnio(anioId) {
  const { rows } = await query(
    `SELECT t.id, t.numero, t.mes_inicio AS "mesInicio", t.mes_fin AS "mesFin", t.cerrado, t.cerrado_en AS "cerradoEn",
            an.tipo_tramo AS tipo
       FROM tramos t JOIN anios_escolares an ON an.id = t.anio_id
      WHERE t.anio_id = $1 ORDER BY t.numero`,
    [anioId],
  );
  return rows;
}

/** El bimestre o trimestre al que pertenece un mes. */
export async function tramoDelPeriodo(periodoId) {
  const { rows } = await query(
    `SELECT t.id, t.numero, t.cerrado, an.tipo_tramo AS tipo
       FROM periodos p
       JOIN tramos t ON t.anio_id = p.anio_id AND p.mes BETWEEN t.mes_inicio AND t.mes_fin
       JOIN anios_escolares an ON an.id = p.anio_id
      WHERE p.id = $1`,
    [periodoId],
  );
  return rows[0] ?? null;
}

const NOMBRE_TRAMO = { BIMESTRE: 'bimestre', TRIMESTRE: 'trimestre' };
export const nombreTramo = (t) => `${NOMBRE_TRAMO[t.tipo] ?? 'tramo'} ${t.numero}`;

/** Un bimestre cerrado ya no se edita: sus notas solo cambian con una corrección autorizada por la dirección. */
export async function exigirTramoAbierto(periodoId, mensaje = 'para cambiar una nota, pide una corrección a la dirección') {
  const tramo = await tramoDelPeriodo(periodoId);
  if (tramo?.cerrado) {
    throw new HttpError(409, `El ${nombreTramo(tramo)} está cerrado: ${mensaje}`);
  }
  return tramo;
}

/** Mes del año escolar al que pertenece una fecha "AAAA-MM-DD" (o null si cae fuera del año). */
export async function periodoDeFecha(anioId, fecha) {
  const { rows } = await query(
    'SELECT id, anio, mes FROM periodos WHERE anio_id = $1 AND anio = $2 AND mes = $3',
    [anioId, Number(fecha.slice(0, 4)), Number(fecha.slice(5, 7))],
  );
  return rows[0] ?? null;
}
