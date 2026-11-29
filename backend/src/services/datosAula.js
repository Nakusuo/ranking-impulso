// Lee de la base de datos lo necesario para calcular rankings de un aula.
// Promedio de cada curso en un mes = promedio de sus pruebas semanales.

import { query } from '../db.js';
import { calcularRanking } from './indice.js';

/** Promedio mensual de cada curso, por estudiante, a partir de las pruebas semanales. */
export const SQL_PROMEDIO_CURSOS = `
  SELECT np.estudiante_id, p.periodo_id, p.aula_id, p.curso_id, c.nombre AS curso, c.priorizado,
         avg(np.nota)::float AS nota, count(*)::int AS pruebas
    FROM notas_prueba np
    JOIN pruebas p ON p.id = np.prueba_id
    JOIN cursos c ON c.id = p.curso_id
   GROUP BY np.estudiante_id, p.periodo_id, p.aula_id, p.curso_id, c.nombre, c.priorizado`;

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
  const [est, reg, notas] = await Promise.all([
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
  ]);
  const registros = new Map(reg.rows.map((r) => [`${r.estudiante_id}-${r.periodo_id}`, r]));
  const notasPor = new Map();
  for (const n of notas.rows) {
    const clave = `${n.estudiante_id}-${n.periodo_id}`;
    if (!notasPor.has(clave)) notasPor.set(clave, []);
    notasPor.get(clave).push({ cursoId: n.curso_id, curso: n.curso, priorizado: n.priorizado, nota: n.nota, pruebas: n.pruebas });
  }
  return { estudiantes: est.rows, registros, notas: notasPor };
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

/** Ranking de un aula en un mes. */
export async function rankingDelMes(aula, periodo) {
  const anterior = await periodoAnterior(periodo);
  const base = await cargarDatos(aula.id, anterior ? [periodo.id, anterior.id] : [periodo.id]);
  const datos = armarDatos(base, periodo.id, anterior?.id);
  return { anterior, datos, resultado: calcularRanking(datos, aula.nivel) };
}

/** Rankings de todos los meses del año escolar hasta el periodo indicado (incluido), en orden. */
export async function rankingsDelAnio(aula, periodo) {
  const { rows: periodos } = await query(
    `SELECT p.id, p.anio, p.mes FROM periodos p JOIN periodos actual ON actual.id = $1
      WHERE p.anio_id = actual.anio_id AND p.mes <= actual.mes ORDER BY p.mes`,
    [periodo.id],
  );
  const base = await cargarDatos(aula.id, periodos.map((p) => p.id));
  return periodos.map((p, i) => {
    const datos = armarDatos(base, p.id, periodos[i - 1]?.id);
    return { periodo: p, datos, resultado: calcularRanking(datos, aula.nivel) };
  });
}
