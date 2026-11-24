// Reglas que proponen beneficios e impulsos a partir del ranking.
// Funciones puras: reciben el ranking ya calculado y devuelven propuestas.
// El tutor decide después si aprueba o descarta cada propuesta.

import { UMBRAL_IMPULSO, TAMANO_TOP } from './indice.js';

/** Catálogo de beneficios (se inserta en la tabla `beneficios`). */
export const CATALOGO = [
  // Reconocimientos del mes
  { codigo: 'DIPLOMA_MES', nombre: 'Diploma del mes', tipo: 'RECONOCIMIENTO', anual: false,
    descripcion: 'Diploma y mención en la formación por estar en el Top 5 del aula.' },
  { codigo: 'INSIGNIA_DESTACADO', nombre: 'Insignia Destacado', tipo: 'RECONOCIMIENTO', anual: false,
    descripcion: 'Insignia en su perfil por formar parte de la Zona Destacada.' },
  { codigo: 'MENCION_MEJORA', nombre: 'Mención Top mejora', tipo: 'RECONOCIMIENTO', anual: false,
    descripcion: 'Reconocimiento por estar entre los 5 que más subieron su promedio en el mes.' },
  { codigo: 'INSIGNIA_SUPERACION', nombre: 'Insignia Superación', tipo: 'RECONOCIMIENTO', anual: false,
    descripcion: 'Salió de la Zona Impulso: su promedio pasó de 13 o menos a más de 13.' },
  { codigo: 'LECTOR_MES', nombre: 'Lector del mes', tipo: 'RECONOCIMIENTO', anual: false,
    descripcion: 'Mayor constancia en la hora de lectura del aula (primaria).' },
  { codigo: 'ELEGIR_ACTIVIDAD', nombre: 'Elegir una actividad del aula', tipo: 'RECONOCIMIENTO', anual: false,
    descripcion: 'Elige una actividad para todo el salón (primaria, Top 5).' },
  // Oportunidades y responsabilidades
  { codigo: 'MENTOR_PAR', nombre: 'Rol de mentor par', tipo: 'OPORTUNIDAD', anual: false,
    descripcion: 'Acompaña a un compañero de la Zona Impulso una vez por semana. Constancia al final del año.' },
  // Apoyo (Zona Impulso)
  { codigo: 'PLAN_APOYO', nombre: 'Plan de apoyo', tipo: 'APOYO', anual: false,
    descripcion: 'Conversación con el tutor, 2 o 3 metas cortas (impulsos) y revisión cada 2 semanas.' },
  { codigo: 'REFORZAMIENTO', nombre: 'Reforzamiento', tipo: 'APOYO', anual: false,
    descripcion: 'Sesiones de refuerzo en el curso con la nota más baja del mes.' },
  { codigo: 'ACOMPANAMIENTO_MENTOR', nombre: 'Mentor asignado', tipo: 'APOYO', anual: false,
    descripcion: 'Un compañero del Top 5 lo acompaña una vez por semana en su curso más difícil.' },
  // Anuales (con los resultados acumulados del año)
  { codigo: 'MEDIA_BECA', nombre: 'Media beca', tipo: 'OPORTUNIDAD', anual: true,
    descripcion: 'Para el Top 5 del año del aula, según el promedio de sus índices mensuales.' },
  { codigo: 'DESCUENTO_PENSION', nombre: 'Descuento en la pensión', tipo: 'OPORTUNIDAD', anual: true,
    descripcion: 'Para quien más mejoró su promedio en el año dentro del aula.' },
  { codigo: 'ORIENTACION_COAR', nombre: 'Orientación para postular al COAR', tipo: 'OPORTUNIDAD', anual: true,
    descripcion: 'Acompañamiento para el Proceso Único de Admisión a los COAR (Top 5 del año, secundaria desde 2.°).' },
  { codigo: 'ORIENTACION_UNIVERSITARIA', nombre: 'Orientación universitaria', tipo: 'OPORTUNIDAD', anual: true,
    descripcion: 'Orientación vocacional, preparación y carta de recomendación (Top 5 del año, 4.° y 5.° de secundaria).' },
];

export const BENEFICIO = Object.fromEntries(CATALOGO.map((b) => [b.codigo, b]));

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
const uno = (n) => Number(n).toFixed(1).replace('.', ',');

/** Curso con el promedio más bajo del mes para un estudiante. */
export function cursoMasBajo(notas) {
  if (!notas?.length) return null;
  return notas.reduce((min, n) => (n.nota < min.nota ? n : min));
}

/**
 * Propuestas del mes.
 * @param {object} resultado salida de calcularRanking
 * @param {Array} datos los mismos datos que recibió calcularRanking (con registro y notas por curso)
 * @param {{nivel:string}} aula
 */
export function proponerMensuales(resultado, datos, aula) {
  const porId = new Map(datos.map((d) => [d.id, d]));
  const propuestas = [];
  const agregar = (estudianteId, codigo, motivo) => propuestas.push({ estudianteId, codigo, motivo });
  const esPrimaria = aula.nivel === 'PRIMARIA';

  for (const e of resultado.ranking) {
    if (e.zona === 'DESTACADA') {
      const motivo = `Puesto ${e.puesto} del aula con índice ${uno(e.indice)}.`;
      agregar(e.id, 'DIPLOMA_MES', motivo);
      agregar(e.id, 'INSIGNIA_DESTACADO', motivo);
      agregar(e.id, 'MENTOR_PAR', `Está en el Top 5 con promedio ${uno(e.promedio)}.`);
      if (esPrimaria) agregar(e.id, 'ELEGIR_ACTIVIDAD', motivo);
    }
    if (e.superacion) {
      agregar(e.id, 'INSIGNIA_SUPERACION', `Subió de ${uno(e.promedioAnterior)} a ${uno(e.promedio)} y salió de la Zona Impulso.`);
    }
    if (e.zona === 'IMPULSO') {
      agregar(e.id, 'PLAN_APOYO', `Promedio del mes ${uno(e.promedio)} (13 o menos).`);
      const bajo = cursoMasBajo(porId.get(e.id)?.notas);
      if (bajo) agregar(e.id, 'REFORZAMIENTO', `Su curso más bajo es ${bajo.curso} con ${uno(bajo.nota)}.`);
      agregar(e.id, 'ACOMPANAMIENTO_MENTOR', 'Un compañero del Top 5 puede acompañarlo una vez por semana.');
    }
  }

  for (const e of resultado.topMejora) {
    agregar(e.id, 'MENCION_MEJORA', `Subió ${uno(e.mejora)} puntos su promedio respecto al mes anterior.`);
  }

  if (esPrimaria) {
    const lectores = datos
      .filter((d) => d.registro && d.registro.lectura_pct >= 90)
      .sort((a, b) => b.registro.lectura_pct - a.registro.lectura_pct);
    if (lectores.length) {
      const mejor = lectores[0];
      agregar(mejor.id, 'LECTOR_MES', `Cumplió el ${mejor.registro.lectura_pct} % de la hora de lectura.`);
    }
  }
  return propuestas;
}

/**
 * Impulsos sugeridos (metas cortas) para un estudiante de la Zona Impulso.
 * @param {object} dato estudiante con registro y notas por curso del mes
 * @param {{mes:number}} periodo
 */
export function sugerirMetas(dato, periodo) {
  const r = dato.registro;
  const siguiente = MESES[periodo.mes % 12];
  const sugerencias = [];
  const bajo = cursoMasBajo(dato.notas);
  if (bajo) sugerencias.push(`Subir ${bajo.curso} a 14 o más en las pruebas semanales de ${siguiente}`);
  if (r) {
    if (r.tareas_pct < 85) sugerencias.push('Entregar todas las tareas de la semana');
    if (r.lectura_pct < 75) sugerencias.push('Leer 20 minutos diarios en la hora de lectura');
    if (r.asistencia_pct < 90) sugerencias.push('Asistir todos los días del mes');
    if (r.puntualidad_pct < 85) sugerencias.push('Llegar a tiempo a la primera hora');
  }
  sugerencias.push(`Superar el promedio de ${UMBRAL_IMPULSO} en ${siguiente}`);
  return [...new Set(sugerencias)].slice(0, 3);
}

/**
 * Resumen anual por estudiante a partir de los rankings de cada mes del año.
 * @param {Array<object>} resultadosPorMes salidas de calcularRanking, en orden cronológico
 */
export function resumenAnual(resultadosPorMes) {
  const acumulado = new Map();
  for (const r of resultadosPorMes) {
    for (const e of r.ranking) {
      const a = acumulado.get(e.id) ?? { id: e.id, nombres: e.nombres, apellidos: e.apellidos, indices: [], promedios: [] };
      a.indices.push(e.indice);
      a.promedios.push(e.promedio);
      acumulado.set(e.id, a);
    }
  }
  const media = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
  return [...acumulado.values()]
    .map((a) => ({
      id: a.id,
      nombres: a.nombres,
      apellidos: a.apellidos,
      meses: a.indices.length,
      indiceAnual: Math.round(media(a.indices) * 10) / 10,
      promedioAnual: Math.round(media(a.promedios) * 100) / 100,
      mejoraAnual: a.promedios.length > 1 ? Math.round((a.promedios.at(-1) - a.promedios[0]) * 100) / 100 : 0,
    }))
    .sort((x, y) => y.indiceAnual - x.indiceAnual || y.promedioAnual - x.promedioAnual);
}

/**
 * Propuestas anuales (becas, descuentos, orientación). Se proponen en el último mes del año escolar.
 * Requiere haber sido evaluado al menos en la mitad de los meses y promedio anual mayor a 13.
 */
export function proponerAnuales(anual, aula, totalMeses) {
  const propuestas = [];
  const elegibles = anual.filter((a) => a.meses >= Math.ceil(totalMeses / 2) && a.promedioAnual > UMBRAL_IMPULSO);
  const top = elegibles.slice(0, TAMANO_TOP);
  const uno2 = (n) => uno(n);
  top.forEach((a, i) => {
    const motivo = `Puesto ${i + 1} del año con índice anual ${uno2(a.indiceAnual)} y promedio ${uno2(a.promedioAnual)}.`;
    propuestas.push({ estudianteId: a.id, codigo: 'MEDIA_BECA', motivo });
    if (aula.nivel === 'SECUNDARIA' && aula.grado >= 2) propuestas.push({ estudianteId: a.id, codigo: 'ORIENTACION_COAR', motivo });
    if (aula.nivel === 'SECUNDARIA' && aula.grado >= 4) propuestas.push({ estudianteId: a.id, codigo: 'ORIENTACION_UNIVERSITARIA', motivo });
  });
  const masMejoro = anual.filter((a) => a.meses >= 2 && a.mejoraAnual > 0).sort((x, y) => y.mejoraAnual - x.mejoraAnual)[0];
  if (masMejoro) {
    propuestas.push({
      estudianteId: masMejoro.id,
      codigo: 'DESCUENTO_PENSION',
      motivo: `Mayor mejora del año en el aula: subió ${uno(masMejoro.mejoraAnual)} puntos su promedio.`,
    });
  }
  return propuestas;
}
