// Reglas del seguimiento de la dirección y del docente (Parte 4).
// Funciones puras: no tocan la base de datos, así se pueden probar solas.

/* ---------- Auditoría de notas ---------- */

/**
 * Qué notas cambian al guardar. Compara las notas que había con las que llegan y devuelve solo las distintas.
 * @param {Map<number, number>} antes nota actual de cada estudiante (sin entrada = no tenía nota)
 * @param {Array<{estudianteId:number, nota:number|null}>} despues nota null = quitarla
 * @returns {Array<{estudianteId:number, anterior:number|null, nueva:number|null}>}
 */
export function diferenciasNotas(antes, despues) {
  const cambios = [];
  for (const { estudianteId, nota } of despues) {
    const anterior = antes.get(estudianteId) ?? null;
    const nueva = nota ?? null;
    if (anterior !== nueva) cambios.push({ estudianteId, anterior, nueva });
  }
  return cambios;
}

/**
 * Al reemplazar todas las notas de una evaluación, quien ya no aparece en la lista pierde su nota.
 * Devuelve la lista completa para diferenciasNotas: las que llegan más las quitadas (null).
 */
export function reemplazoCompleto(antes, nuevas) {
  const llegan = new Set(nuevas.map((n) => n.estudianteId));
  const quitadas = [...antes.keys()].filter((id) => !llegan.has(id)).map((estudianteId) => ({ estudianteId, nota: null }));
  return [...nuevas, ...quitadas];
}

/* ---------- Notas atrasadas (HU-22) ---------- */

/** Días sin una evaluación nueva desde los que un curso se considera atrasado (unas dos semanas de clase). */
export const DIAS_SIN_EVALUAR = 10;
/** Parte del aula que puede quedar sin nota en una evaluación (faltas a la prueba) antes de marcarla incompleta. */
export const FALTANTES_TOLERADOS = 0.1;

/** Días entre dos fechas "AAAA-MM-DD" (b − a). */
export function diasEntre(a, b) {
  const [ya, ma, da] = a.split('-').map(Number);
  const [yb, mb, db] = b.split('-').map(Number);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86_400_000);
}

/**
 * Estado del registro de notas de un curso en un aula.
 * @param {object} d
 * @param {string|null} d.ultimaFecha fecha de la evaluación más reciente del año (o null)
 * @param {string} d.hoy fecha de hoy "AAAA-MM-DD"
 * @param {number} d.estudiantes estudiantes del aula
 * @param {Array<{notas:number}>} d.evaluaciones evaluaciones del mes en curso con cuántas notas tienen
 * @returns {{estado:'SIN_EVALUACIONES'|'ATRASADO'|'INCOMPLETO'|'AL_DIA', diasSinEvaluar:number|null, incompletas:number}}
 */
export function estadoRegistro({ ultimaFecha, hoy, estudiantes, evaluaciones }) {
  const minimo = Math.ceil(estudiantes * (1 - FALTANTES_TOLERADOS));
  const incompletas = evaluaciones.filter((e) => e.notas < minimo).length;
  if (!ultimaFecha) return { estado: 'SIN_EVALUACIONES', diasSinEvaluar: null, incompletas };
  const diasSinEvaluar = Math.max(0, diasEntre(ultimaFecha, hoy));
  if (diasSinEvaluar > DIAS_SIN_EVALUAR) return { estado: 'ATRASADO', diasSinEvaluar, incompletas };
  if (incompletas > 0) return { estado: 'INCOMPLETO', diasSinEvaluar, incompletas };
  return { estado: 'AL_DIA', diasSinEvaluar, incompletas };
}

/* ---------- Reforzamiento (HU-28) ---------- */

/** Puntos que debe bajar el promedio del curso de un mes a otro para avisar al profesor. */
export const BAJADA_ALERTA = 2;

/**
 * ¿Necesita reforzamiento en el curso? Usa el promedio del mes en ese curso.
 * ALTO: promedio menor que 11 (C, en inicio). MEDIO: 13 o menos (la línea de la Zona Impulso) o bajó 2 puntos o más.
 * @returns {{nivel:'ALTO'|'MEDIO'|null, motivos:string[]}}
 */
export function necesitaRefuerzo({ promedio, anterior = null }) {
  if (promedio == null) return { nivel: null, motivos: [] };
  const motivos = [];
  let nivel = null;
  if (promedio < 10.5) {
    nivel = 'ALTO';
    motivos.push('Promedio en inicio (C)');
  } else if (promedio <= 13) {
    nivel = 'MEDIO';
    motivos.push('Promedio de 13 o menos');
  }
  if (anterior != null && anterior - promedio >= BAJADA_ALERTA) {
    nivel ??= 'MEDIO';
    motivos.push(`Bajó ${(Math.round((anterior - promedio) * 10) / 10).toString().replace('.', ',')} puntos`);
  }
  return { nivel, motivos };
}

/* ---------- Panel del colegio (HU-20 y HU-21) ---------- */

/**
 * Junta filas de aulas en grupos (por grado, por nivel o todo el colegio).
 * El promedio se pondera por evaluados: un aula de 30 pesa más que una de 20.
 * @param {Array<{evaluados:number, promedio:number|null, estudiantes:number, zonas:{DESTACADA:number,AVANCE:number,IMPULSO:number}, asistenciaPct:number|null}>} filas
 */
export function combinarAulas(filas) {
  const zonas = { DESTACADA: 0, AVANCE: 0, IMPULSO: 0 };
  let evaluados = 0;
  let estudiantes = 0;
  let suma = 0;
  let sumaAsistencia = 0;
  let conAsistencia = 0;
  for (const f of filas) {
    estudiantes += f.estudiantes;
    evaluados += f.evaluados;
    if (f.promedio != null) suma += f.promedio * f.evaluados;
    for (const z of Object.keys(zonas)) zonas[z] += f.zonas[z];
    if (f.asistenciaPct != null) {
      sumaAsistencia += f.asistenciaPct * f.evaluados;
      conAsistencia += f.evaluados;
    }
  }
  return {
    aulas: filas.length,
    estudiantes,
    evaluados,
    promedio: evaluados ? Math.round((suma / evaluados) * 100) / 100 : null,
    zonas,
    asistenciaPct: conAsistencia ? Math.round(sumaAsistencia / conAsistencia) : null,
  };
}
