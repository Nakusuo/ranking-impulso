import { Router } from 'express';
import { query } from '../db.js';
import { HttpError, noEncontrado } from '../errors.js';
import { idSchema } from '../validacion.js';
import { rankingsDelAnio } from '../services/datosAula.js';
import { BENEFICIO } from '../services/beneficios.js';
import { periodosDelAnio } from '../services/anio.js';

// Portal del estudiante: solo ve sus propios datos.
const router = Router();

/** El estudiante con su aula del año más reciente en que estuvo matriculado. */
async function miFicha(usuarioId) {
  const { rows } = await query(
    `SELECT e.id, e.nombres, e.apellidos, e.codigo, a.id AS aula_id, a.nombre AS aula, a.nivel, a.grado, a.tutor_id,
            a.anio_id, u.nombre AS tutor
       FROM estudiantes e
       JOIN matriculas m ON m.estudiante_id = e.id
       JOIN aulas a ON a.id = m.aula_id
       JOIN anios_escolares an ON an.id = m.anio_id AND an.estado <> 'PREPARACION'
       LEFT JOIN usuarios u ON u.id = a.tutor_id
      WHERE e.usuario_id = $1
      ORDER BY an.anio DESC LIMIT 1`,
    [usuarioId],
  );
  if (!rows[0]) throw new HttpError(404, 'Tu cuenta no está vinculada a ningún estudiante');
  return rows[0];
}

const corto = (e) => ({ nombres: e.nombres, apellido: e.apellidos.split(' ')[0] });

// GET /api/mi-avance?periodo=ID (sin periodo: el último mes)
router.get('/mi-avance', async (req, res) => {
  const yo = await miFicha(req.usuario.id);
  const aula = { id: yo.aula_id, nombre: yo.aula, nivel: yo.nivel, grado: yo.grado };
  const esPrimaria = yo.nivel === 'PRIMARIA';

  const periodos = (await periodosDelAnio(yo.anio_id)).map(({ id, anio, mes }) => ({ id, anio, mes }));
  if (!periodos.length) throw noEncontrado('Periodo');
  const periodoId = req.query.periodo ? idSchema.parse(req.query.periodo) : periodos[0].id;
  const periodo = periodos.find((p) => p.id === periodoId);
  if (!periodo) throw noEncontrado('Periodo');

  // Rankings del año para ver la evolución personal
  const meses = await rankingsDelAnio(aula, periodos[0]);
  const evolucion = meses.map(({ periodo: p, resultado }) => {
    const mio = resultado.ranking.find((e) => e.id === yo.id);
    return {
      periodoId: p.id,
      mes: p.mes,
      anio: p.anio,
      promedio: mio?.promedio ?? null,
      indice: esPrimaria ? null : mio?.indice ?? null,
      zona: mio?.zona ?? null,
    };
  });
  const delMes = meses.find((m) => m.periodo.id === periodo.id);
  const mio = delMes?.resultado.ranking.find((e) => e.id === yo.id) ?? null;
  const misDatos = delMes?.datos.find((d) => d.id === yo.id);

  const [{ rows: pruebas }, { rows: beneficios }, { rows: metas }] = await Promise.all([
    query(
      `SELECT c.id AS "cursoId", c.nombre AS curso, c.priorizado, p.semana, p.fecha, p.tema, np.nota
         FROM pruebas p
         JOIN cursos c ON c.id = p.curso_id
         LEFT JOIN notas_prueba np ON np.prueba_id = p.id AND np.estudiante_id = $1
        WHERE p.aula_id = $2 AND p.periodo_id = $3
        ORDER BY c.priorizado DESC, c.id, p.semana`,
      [yo.id, yo.aula_id, periodo.id],
    ),
    query(
      `SELECT d.beneficio_codigo AS codigo, d.motivo, d.decidido_en AS "decididoEn", pe.anio, pe.mes
         FROM decisiones_beneficio d JOIN periodos pe ON pe.id = d.periodo_id
        WHERE d.estudiante_id = $1 AND d.estado = 'APROBADO'
        ORDER BY pe.anio DESC, pe.mes DESC, d.beneficio_codigo`,
      [yo.id],
    ),
    query(
      `SELECT m.id, m.descripcion, m.estado, pe.anio, pe.mes, pe.id AS "periodoId"
         FROM metas m JOIN periodos pe ON pe.id = m.periodo_id
        WHERE m.estudiante_id = $1 ORDER BY pe.anio DESC, pe.mes DESC, m.id`,
      [yo.id],
    ),
  ]);

  // Notas semanales agrupadas por curso
  const cursos = new Map();
  for (const p of pruebas) {
    if (!cursos.has(p.cursoId)) cursos.set(p.cursoId, { cursoId: p.cursoId, curso: p.curso, priorizado: p.priorizado, pruebas: [] });
    cursos.get(p.cursoId).pruebas.push({ semana: p.semana, fecha: p.fecha, tema: p.tema, nota: p.nota });
  }
  const notasPorCurso = [...cursos.values()].map((c) => {
    const conNota = c.pruebas.filter((p) => p.nota != null);
    return {
      ...c,
      promedio: conNota.length ? Math.round((conNota.reduce((s, p) => s + p.nota, 0) / conNota.length) * 10) / 10 : null,
    };
  });

  const resultado = delMes?.resultado;
  res.json({
    estudiante: { id: yo.id, nombres: yo.nombres, apellidos: yo.apellidos, codigo: yo.codigo },
    aula: { ...aula, tutor: yo.tutor },
    periodos,
    periodo,
    muestraPuesto: !esPrimaria, // en primaria no se muestra el número de puesto
    actual: mio
      ? {
          zona: mio.zona,
          promedio: mio.promedio,
          promedioAnterior: mio.promedioAnterior,
          mejora: mio.mejora,
          superacion: mio.superacion,
          indice: esPrimaria ? null : mio.indice,
          puesto: esPrimaria ? null : mio.puesto,
          evaluados: resultado.ranking.length,
          componentes: mio.componentes,
          pesos: resultado.pesos,
        }
      : null,
    habitos: misDatos?.registro
      ? {
          asistencia: misDatos.registro.asistencia_pct,
          puntualidad: misDatos.registro.puntualidad_pct,
          tareas: misDatos.registro.tareas_pct,
          lectura: misDatos.registro.lectura_pct,
        }
      : null,
    evolucion,
    notasPorCurso,
    top5: resultado ? resultado.top5.map(corto) : [],
    topMejora: resultado ? resultado.topMejora.map((e) => ({ ...corto(e), mejora: e.mejora })) : [],
    beneficios: beneficios.map((b) => ({ ...b, ...BENEFICIO[b.codigo] })),
    metas,
  });
});

export default router;
