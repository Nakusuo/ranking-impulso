// Lee de la base de datos lo necesario para calcular rankings de un aula.
// Promedio de cada curso en un mes = promedio de sus pruebas semanales.

import { query } from '../db.js';
import { calcularRanking } from './indice.js';
import { DIAS_MINIMOS_ASISTENCIA, resumenAsistencia } from './calificacion.js';

/** Promedio de cada tipo de evaluación (prueba semanal, tarea...) por estudiante, curso y mes. */
const SQL_PROMEDIO_TIPOS = `
  SELECT np.estudiante_id, p.periodo_id, p.aula_id, p.curso_id, te.peso, avg(np.nota) AS nota, count(*) AS n
    FROM notas_prueba np
    JOIN pruebas p ON p.id = np.prueba_id
    JOIN tipos_evaluacion te ON te.id = p.tipo_id
   GROUP BY np.estudiante_id, p.periodo_id, p.aula_id, p.curso_id, te.id, te.peso`;

/**
 * Promedio mensual de cada curso, por estudiante: los tipos de evaluación se combinan según su peso
 * (igual que promedioPorTipos en services/calificacion.js).
 */
export const SQL_PROMEDIO_CURSOS = `
  SELECT t.estudiante_id, t.periodo_id, t.aula_id, t.curso_id, c.nombre AS curso, c.priorizado,
         (sum(t.nota * t.peso) / sum(t.peso))::float AS nota, sum(t.n)::int AS pruebas
    FROM (${SQL_PROMEDIO_TIPOS}) t
    JOIN cursos c ON c.id = t.curso_id
   GROUP BY t.estudiante_id, t.periodo_id, t.aula_id, t.curso_id, c.nombre, c.priorizado`;

/**
 * Promedio ponderado del mes por estudiante (cursos priorizados x2), solo para quien
 * también tiene su registro de hábitos y convivencia. Mismo redondeo que services/indice.js.
 */
export const SQL_PROMEDIOS_EVALUADOS = `
  SELECT pc.estudiante_id, pc.periodo_id, pc.aula_id,
         round((sum(pc.nota * CASE WHEN pc.priorizado THEN 2 ELSE 1 END)
               / sum(CASE WHEN pc.priorizado THEN 2 ELSE 1 END))::numeric, 2) AS promedio
    FROM (${SQL_PROMEDIO_CURSOS}) pc
    JOIN registros_mensuales r ON r.estudiante_id = pc.estudiante_id AND r.periodo_id = pc.periodo_id
   GROUP BY pc.estudiante_id, pc.periodo_id, pc.aula_id`;

/** Mes anterior dentro del mismo año escolar (marzo no se compara con el año pasado: era otra aula). */
export async function periodoAnterior(periodo) {
  const { rows } = await query(
    `SELECT p.id, p.anio, p.mes FROM periodos p JOIN periodos actual ON actual.id = $1
      WHERE p.anio_id = actual.anio_id AND p.mes < actual.mes ORDER BY p.mes DESC LIMIT 1`,
    [periodo.id],
  );
  return rows[0] ?? null;
}

/** Estudiantes matriculados en un aula. */
export const SQL_ESTUDIANTES_AULA = `
  SELECT e.id, e.nombres, e.apellidos, e.codigo
    FROM estudiantes e JOIN matriculas m ON m.estudiante_id = e.id
   WHERE m.aula_id = $1 ORDER BY e.apellidos, e.nombres`;

/** Estudiantes, registros y promedios por curso de un aula en los periodos indicados. */
export async function cargarDatos(aulaId, periodoIds) {
  const [est, reg, notas, asis] = await Promise.all([
    query(SQL_ESTUDIANTES_AULA, [aulaId]),
    query(
      `SELECT r.* FROM registros_mensuales r JOIN matriculas m ON m.estudiante_id = r.estudiante_id
        WHERE m.aula_id = $1 AND r.periodo_id = ANY($2::int[])`,
      [aulaId, periodoIds],
    ),
    query(
      `SELECT * FROM (${SQL_PROMEDIO_CURSOS}) pc WHERE pc.aula_id = $1 AND pc.periodo_id = ANY($2::int[]) ORDER BY pc.curso_id`,
      [aulaId, periodoIds],
    ),
    query(
      `SELECT a.estudiante_id, pe.id AS periodo_id, array_agg(a.estado::text) AS estados
         FROM asistencias a
         JOIN periodos pe ON pe.anio = extract(year FROM a.fecha) AND pe.mes = extract(month FROM a.fecha)
        WHERE a.aula_id = $1 AND pe.id = ANY($2::int[])
        GROUP BY a.estudiante_id, pe.id`,
      [aulaId, periodoIds],
    ),
  ]);
  // Si el mes tiene suficiente asistencia diaria, la asistencia y la puntualidad salen de ahí (no de lo que escribió el tutor)
  const asistencia = new Map(asis.rows.map((a) => [`${a.estudiante_id}-${a.periodo_id}`, resumenAsistencia(a.estados)]));
  const registros = new Map(
    reg.rows.map((r) => {
      const clave = `${r.estudiante_id}-${r.periodo_id}`;
      const diaria = asistencia.get(clave);
      if (!diaria || diaria.dias < DIAS_MINIMOS_ASISTENCIA) return [clave, r];
      return [clave, { ...r, asistencia_pct: diaria.asistenciaPct, puntualidad_pct: diaria.puntualidadPct ?? r.puntualidad_pct }];
    }),
  );
  const notasPor = new Map();
  for (const n of notas.rows) {
    const clave = `${n.estudiante_id}-${n.periodo_id}`;
    if (!notasPor.has(clave)) notasPor.set(clave, []);
    notasPor.get(clave).push({ cursoId: n.curso_id, curso: n.curso, priorizado: n.priorizado, nota: n.nota, pruebas: n.pruebas });
  }
  return { estudiantes: est.rows, registros, notas: notasPor, asistencia };
}

/** Arma la entrada de calcularRanking para un mes, usando el mes anterior para la mejora. */
function armarDatos(base, periodoId, anteriorId) {
  return base.estudiantes.map((e) => ({
    ...e,
    registro: base.registros.get(`${e.id}-${periodoId}`) ?? null,
    notas: base.notas.get(`${e.id}-${periodoId}`) ?? [],
    notasAnteriores: anteriorId ? base.notas.get(`${e.id}-${anteriorId}`) ?? [] : [],
  }));
}

/**
 * Fotos del cierre mensual (HU-31): Map periodoId → { resultado, cerradoEn, automatico }.
 * Un mes cerrado muestra el ranking tal como quedó al cerrarlo, aunque después se corrija una nota.
 */
export async function fotosDelAula(aulaId, periodoIds) {
  const { rows } = await query(
    `SELECT periodo_id, resultado, cerrado_en, automatico FROM cierres_mes WHERE aula_id = $1 AND periodo_id = ANY($2::int[])`,
    [aulaId, periodoIds],
  );
  return new Map(rows.map((r) => [r.periodo_id, { resultado: r.resultado, cerradoEn: r.cerrado_en, automatico: r.automatico }]));
}

/** Ranking de un aula en un mes (de la foto del cierre si el mes ya cerró). Con calcular: true, siempre lo recalcula. */
export async function rankingDelMes(aula, periodo, { calcular = false } = {}) {
  const anterior = await periodoAnterior(periodo);
  const [base, fotos] = await Promise.all([
    cargarDatos(aula.id, anterior ? [periodo.id, anterior.id] : [periodo.id]),
    calcular ? new Map() : fotosDelAula(aula.id, [periodo.id]),
  ]);
  const datos = armarDatos(base, periodo.id, anterior?.id);
  const foto = fotos.get(periodo.id);
  return {
    anterior,
    datos,
    resultado: foto?.resultado ?? calcularRanking(datos, aula.nivel),
    cierre: foto ? { cerradoEn: foto.cerradoEn, automatico: foto.automatico } : null,
  };
}

/** Rankings de todos los meses del año escolar hasta el periodo indicado (incluido), en orden. */
export async function rankingsDelAnio(aula, periodo) {
  const { rows: periodos } = await query(
    `SELECT p.id, p.anio, p.mes FROM periodos p JOIN periodos actual ON actual.id = $1
      WHERE p.anio_id = actual.anio_id AND p.mes <= actual.mes ORDER BY p.mes`,
    [periodo.id],
  );
  const ids = periodos.map((p) => p.id);
  const [base, fotos] = await Promise.all([cargarDatos(aula.id, ids), fotosDelAula(aula.id, ids)]);
  return periodos.map((p, i) => {
    const datos = armarDatos(base, p.id, periodos[i - 1]?.id);
    const foto = fotos.get(p.id);
    return { periodo: p, datos, resultado: foto?.resultado ?? calcularRanking(datos, aula.nivel), cerrado: Boolean(foto) };
  });
}
