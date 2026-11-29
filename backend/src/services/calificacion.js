// Reglas de calificación y asistencia.
// Funciones puras: no tocan la base de datos, así se pueden probar solas.

/**
 * Promedio de un curso con evaluaciones de distintos tipos.
 * Primero promedia las notas de cada tipo; luego combina los tipos según su peso.
 * Solo cuentan los tipos que tienen notas (si no hubo exposición, no baja el promedio).
 * @param {Array<{nota:number, tipoId:number}>} notas
 * @param {Record<number, number>} pesos peso de cada tipo (relativo, no tienen que sumar 100)
 * @returns {number|null}
 */
export function promedioPorTipos(notas, pesos) {
  const porTipo = new Map();
  for (const { nota, tipoId } of notas) {
    if (nota == null) continue;
    const acc = porTipo.get(tipoId) ?? { suma: 0, n: 0 };
    acc.suma += nota;
    acc.n += 1;
    porTipo.set(tipoId, acc);
  }
  let suma = 0;
  let pesoTotal = 0;
  for (const [tipoId, { suma: s, n }] of porTipo) {
    const peso = pesos[tipoId] ?? 1;
    suma += (s / n) * peso;
    pesoTotal += peso;
  }
  return pesoTotal ? Math.round((suma / pesoTotal) * 100) / 100 : null;
}

/** Redondeo vigesimal de la libreta: al entero, .5 sube (13,5 → 14). */
export const redondearNota = (n) => (n == null ? null : Math.floor(n + 0.5));

// Equivalencia de la escala vigesimal a la escala literal del Currículo Nacional (MINEDU)
export const ESCALA_LITERAL = [
  { letra: 'AD', desde: 18, nombre: 'Logro destacado' },
  { letra: 'A', desde: 14, nombre: 'Logro esperado' },
  { letra: 'B', desde: 11, nombre: 'En proceso' },
  { letra: 'C', desde: 0, nombre: 'En inicio' },
];

/** Letra de la libreta para un promedio (se redondea antes). */
export function calificacionLiteral(promedio) {
  const n = redondearNota(promedio);
  if (n == null) return null;
  return ESCALA_LITERAL.find((e) => n >= e.desde).letra;
}

/**
 * Resumen de la asistencia diaria de un estudiante.
 * Asistió = presente, tarde o falta justificada. Puntual = presente, sobre los días que asistió en persona.
 * @param {Array<'PRESENTE'|'TARDE'|'FALTA'|'JUSTIFICADA'>} estados
 */
export function resumenAsistencia(estados) {
  const c = { PRESENTE: 0, TARDE: 0, FALTA: 0, JUSTIFICADA: 0 };
  for (const e of estados) c[e] += 1;
  const dias = estados.length;
  const asistio = c.PRESENTE + c.TARDE + c.JUSTIFICADA;
  const enPersona = c.PRESENTE + c.TARDE;
  return {
    dias,
    presentes: c.PRESENTE,
    tardes: c.TARDE,
    faltas: c.FALTA,
    justificadas: c.JUSTIFICADA,
    asistenciaPct: dias ? Math.round((asistio / dias) * 100) : null,
    puntualidadPct: enPersona ? Math.round((c.PRESENTE / enPersona) * 100) : null,
  };
}

/**
 * Días de asistencia diaria que debe tener un estudiante en el mes para que reemplace el porcentaje que escribió el tutor.
 * Con menos días (por ejemplo, el mes en que el colegio empieza a usarla) una sola tardanza deformaría el mes.
 */
export const DIAS_MINIMOS_ASISTENCIA = 5;

/** Semana del mes (1 a 5) de una fecha "AAAA-MM-DD". */
export const semanaDelMes = (fecha) => Math.min(5, Math.ceil(Number(fecha.slice(8, 10)) / 7));
