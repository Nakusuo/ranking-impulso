// Reglas de la Parte 5: contraseñas, cierre mensual, alertas tempranas y mentoría par.
// Funciones puras: no tocan la base de datos, así se pueden probar solas.
import { diasEntre } from './seguimiento.js';

/* ---------- Contraseñas (HU-34) ---------- */

const COMUNES = new Set(['12345678', '123456789', '87654321', 'password', 'contraseña', 'contrasena', 'impulso2026', 'qwerty123', 'colegio123']);

/**
 * Revisa una contraseña nueva. Devuelve el motivo si no sirve, o null si está bien.
 * Mínimo 8 caracteres, con letras y números, distinta de la actual y sin el correo, el DNI ni el nombre.
 */
export function problemaPassword(nueva, { actual = null, email = null, dni = null, nombre = null } = {}) {
  if (nueva.length < 8) return 'Usa al menos 8 caracteres';
  if (nueva.length > 72) return 'Usa como máximo 72 caracteres';
  if (!/[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(nueva) || !/[0-9]/.test(nueva)) return 'Combina letras y números';
  if (actual != null && nueva === actual) return 'Debe ser distinta de la contraseña actual';
  const minuscula = nueva.toLowerCase();
  if (COMUNES.has(minuscula)) return 'Es demasiado fácil de adivinar';
  const usuarioCorreo = email?.split('@')[0]?.toLowerCase();
  if (usuarioCorreo && usuarioCorreo.length >= 4 && minuscula.includes(usuarioCorreo)) return 'No uses tu correo en la contraseña';
  if (dni && minuscula.includes(dni.toLowerCase())) return 'No uses tu DNI en la contraseña';
  const palabras = (nombre ?? '').toLowerCase().split(/\s+/).filter((p) => p.length >= 4);
  if (palabras.some((p) => minuscula.includes(p))) return 'No uses tu nombre en la contraseña';
  return null;
}

/* ---------- Cierre mensual (HU-31) ---------- */

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
export const nombreMesCorto = ({ mes }) => MESES[mes - 1];

/** ¿Ya terminó el mes? (hoy es "AAAA-MM-DD"; el mes termina cuando empieza el siguiente) */
export function mesTerminado({ anio, mes }, hoy) {
  const [y, m] = hoy.split('-').map(Number);
  return y > anio || (y === anio && m > mes);
}

/**
 * Meses del año que ya terminaron y les falta cerrar alguna aula.
 * @param {Array<{id:number, anio:number, mes:number}>} periodos
 * @param {number[]} aulaIds
 * @param {Set<string>} cerrados claves "aulaId-periodoId" ya cerradas
 * @returns {Array<{periodo:object, aulaIds:number[]}>} en orden de mes (los anteriores primero, por la mejora)
 */
export function mesesPorCerrar(periodos, aulaIds, cerrados, hoy) {
  return [...periodos]
    .sort((a, b) => a.anio - b.anio || a.mes - b.mes)
    .filter((p) => mesTerminado(p, hoy))
    .map((p) => ({ periodo: p, aulaIds: aulaIds.filter((a) => !cerrados.has(`${a}-${p.id}`)) }))
    .filter((m) => m.aulaIds.length > 0);
}

/* ---------- Alertas tempranas (HU-30) ---------- */

export const FALTAS_ALERTA = 3; // faltas sin justificar en el mes
export const ASISTENCIA_ALERTA = 85; // % del mes que escribió el tutor, si no hay asistencia diaria
export const BAJA_ALERTA = 2; // puntos de promedio respecto al mes anterior

const coma = (n) => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');

/**
 * Alertas de un estudiante en el mes. El promedio puede ser parcial (el mes en curso).
 * BAJO_13: el mes anterior estaba sobre 13 y ahora tiene 13 o menos (entró a la Zona Impulso).
 * BAJA_FUERTE: bajó 2 puntos o más sin llegar a 13.
 * FALTAS: 3 faltas o más en el mes (asistencia diaria) o, si no hay asistencia diaria, menos de 85 %.
 */
export function alertasDelEstudiante({ promedio = null, promedioAnterior = null, faltas = null, asistenciaPct = null }) {
  const alertas = [];
  if (promedio != null && promedioAnterior != null) {
    if (promedioAnterior > 13 && promedio <= 13) {
      alertas.push({ tipo: 'BAJO_13', texto: `Bajó de ${coma(promedioAnterior)} a ${coma(promedio)}: entra a la Zona Impulso` });
    } else if (promedioAnterior - promedio >= BAJA_ALERTA) {
      alertas.push({ tipo: 'BAJA_FUERTE', texto: `Bajó ${coma(promedioAnterior - promedio)} puntos (de ${coma(promedioAnterior)} a ${coma(promedio)})` });
    }
  }
  if (faltas != null) {
    if (faltas >= FALTAS_ALERTA) alertas.push({ tipo: 'FALTAS', texto: `${faltas} faltas sin justificar este mes` });
  } else if (asistenciaPct != null && asistenciaPct < ASISTENCIA_ALERTA) {
    alertas.push({ tipo: 'FALTAS', texto: `Asistencia de ${asistenciaPct} % este mes` });
  }
  return alertas;
}

/* ---------- Mentoría par (HU-33) ---------- */

export const MENTOREADOS_POR_MENTOR = 2;
export const DIAS_ENTRE_SESIONES = 10; // se reúnen una vez por semana; con 10 días sin sesión, se avisa

/**
 * Sugiere parejas: a cada estudiante que necesita mentor (el de promedio más bajo primero) le toca
 * el mentor libre que mejor nota tiene en su curso más bajo. Un mentor acompaña a lo más a 2.
 * @param {Array<{id:number, notas:Array<{cursoId:number, curso:string, nota:number}>}>} mentores
 * @param {Array<{id:number, promedio:number|null, notas:Array<{cursoId:number, curso:string, nota:number}>}>} mentoreados
 * @param {Map<number, number>} ocupados mentorías activas que ya tiene cada mentor
 */
export function sugerirParejas(mentores, mentoreados, ocupados = new Map()) {
  const carga = new Map(mentores.map((m) => [m.id, ocupados.get(m.id) ?? 0]));
  const parejas = [];
  const orden = [...mentoreados].sort((a, b) => (a.promedio ?? 99) - (b.promedio ?? 99));
  for (const e of orden) {
    const masBajo = [...e.notas].sort((a, b) => a.nota - b.nota)[0] ?? null;
    const libres = mentores.filter((m) => m.id !== e.id && carga.get(m.id) < MENTOREADOS_POR_MENTOR);
    if (!libres.length) break;
    const notaEn = (m) => (masBajo ? m.notas.find((n) => n.cursoId === masBajo.cursoId)?.nota ?? 0 : 0);
    const mentor = libres.sort((a, b) => notaEn(b) - notaEn(a) || carga.get(a.id) - carga.get(b.id) || a.id - b.id)[0];
    carga.set(mentor.id, carga.get(mentor.id) + 1);
    parejas.push({ mentorId: mentor.id, mentoreadoId: e.id, cursoId: masBajo?.cursoId ?? null, curso: masBajo?.curso ?? null });
  }
  return parejas;
}

/**
 * Seguimiento de una mentoría activa.
 * @param {{inicio:string, ultimaSesion:string|null, hoy:string}} d fechas "AAAA-MM-DD"
 * @returns {'AL_DIA'|'SIN_SESIONES'|'ATRASADA'}
 */
export function estadoMentoria({ inicio, ultimaSesion, hoy }) {
  const desde = ultimaSesion ?? inicio;
  if (diasEntre(desde, hoy) <= DIAS_ENTRE_SESIONES) return 'AL_DIA';
  return ultimaSesion ? 'ATRASADA' : 'SIN_SESIONES';
}
