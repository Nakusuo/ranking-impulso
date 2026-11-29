// Libreta del bimestre o trimestre: promedio de cada curso con su letra (AD, A, B, C) y la asistencia del tramo.
import { query } from '../db.js';
import { HttpError, noEncontrado } from '../errors.js';
import { periodoActual, tramosDelAnio } from './anio.js';
import { calificacionLiteral, promedioPorTipos, redondearNota, resumenAsistencia } from './calificacion.js';

/** El tramo pedido (?tramo=N) o el del mes en curso; si el año ya terminó, el último. */
export async function elegirTramo(anioId, numero) {
  const tramos = await tramosDelAnio(anioId);
  if (!tramos.length) throw new HttpError(409, 'El año escolar no tiene bimestres ni trimestres configurados');
  if (numero) {
    const t = tramos.find((x) => x.numero === Number(numero));
    if (!t) throw noEncontrado('Bimestre o trimestre');
    return { tramo: t, tramos };
  }
  const actual = await periodoActual(anioId); // el mes en curso del año (o el último que ya empezó)
  return { tramo: tramos.find((t) => actual && actual.mes >= t.mesInicio && actual.mes <= t.mesFin) ?? tramos.at(-1), tramos };
}

/**
 * Libreta de un aula en un tramo.
 * @param {{id:number, nivel:string, anio_id:number}} aula
 * @param {{mesInicio:number, mesFin:number}} tramo
 * @param {number|null} soloEstudianteId para el portal del estudiante (solo su fila)
 */
export async function libretaDelAula(aula, tramo, soloEstudianteId = null) {
  const [{ rows: cursos }, { rows: estudiantes }, { rows: notas }, { rows: tipos }, { rows: asistencias }] = await Promise.all([
    query(
      `SELECT c.id, c.nombre, c.priorizado, u.nombre AS docente
         FROM cursos c
         LEFT JOIN asignaciones asg ON asg.curso_id = c.id AND asg.aula_id = $1
         LEFT JOIN usuarios u ON u.id = asg.docente_id
        WHERE c.nivel = $2 AND (c.activo OR EXISTS (SELECT 1 FROM pruebas p WHERE p.curso_id = c.id AND p.aula_id = $1))
        ORDER BY c.priorizado DESC, c.id`,
      [aula.id, aula.nivel],
    ),
    query(
      `SELECT e.id, e.nombres, e.apellidos, e.codigo, e.dni
         FROM estudiantes e JOIN matriculas m ON m.estudiante_id = e.id
        WHERE m.aula_id = $1 AND ($2::int IS NULL OR e.id = $2)
        ORDER BY e.apellidos, e.nombres`,
      [aula.id, soloEstudianteId],
    ),
    query(
      `SELECT np.estudiante_id, p.curso_id, p.tipo_id, np.nota
         FROM notas_prueba np
         JOIN pruebas p ON p.id = np.prueba_id
         JOIN periodos pe ON pe.id = p.periodo_id
        WHERE p.aula_id = $1 AND pe.anio_id = $2 AND pe.mes BETWEEN $3 AND $4 AND ($5::int IS NULL OR np.estudiante_id = $5)`,
      [aula.id, aula.anio_id, tramo.mesInicio, tramo.mesFin, soloEstudianteId],
    ),
    query('SELECT id, peso FROM tipos_evaluacion'),
    query(
      `SELECT s.estudiante_id, array_agg(s.estado::text) AS estados
         FROM asistencias s
         JOIN periodos pe ON pe.anio = extract(year FROM s.fecha) AND pe.mes = extract(month FROM s.fecha)
        WHERE s.aula_id = $1 AND pe.anio_id = $2 AND pe.mes BETWEEN $3 AND $4 AND ($5::int IS NULL OR s.estudiante_id = $5)
        GROUP BY s.estudiante_id`,
      [aula.id, aula.anio_id, tramo.mesInicio, tramo.mesFin, soloEstudianteId],
    ),
  ]);

  const pesos = Object.fromEntries(tipos.map((t) => [t.id, t.peso]));
  const porEstudianteCurso = new Map();
  for (const n of notas) {
    const clave = `${n.estudiante_id}-${n.curso_id}`;
    if (!porEstudianteCurso.has(clave)) porEstudianteCurso.set(clave, []);
    porEstudianteCurso.get(clave).push({ nota: n.nota, tipoId: n.tipo_id });
  }
  const asistenciaDe = new Map(asistencias.map((a) => [a.estudiante_id, resumenAsistencia(a.estados)]));

  return {
    cursos,
    estudiantes: estudiantes.map((e) => ({
      ...e,
      cursos: Object.fromEntries(
        cursos.map((c) => {
          const promedio = promedioPorTipos(porEstudianteCurso.get(`${e.id}-${c.id}`) ?? [], pesos);
          return [c.id, promedio == null ? null : { promedio, nota: redondearNota(promedio), literal: calificacionLiteral(promedio) }];
        }),
      ),
      asistencia: asistenciaDe.get(e.id) ?? null,
    })),
  };
}
