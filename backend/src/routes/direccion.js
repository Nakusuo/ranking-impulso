import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { HttpError } from '../errors.js';
import { nivelDeAcceso } from '../middleware/auth.js';
import { idSchema } from '../validacion.js';
import { anioActivo, anioDeConsulta, hoyLima, obtenerPeriodo, periodoActual, periodosDelAnio } from '../services/anio.js';
import { SQL_PROMEDIO_CURSOS, SQL_PROMEDIOS_EVALUADOS, rankingDelMes } from '../services/datosAula.js';
import { combinarAulas, estadoRegistro } from '../services/seguimiento.js';
import { cerrarMesesPendientes } from '../services/cierre.js';

// Dirección y subdirección: vista de todo el colegio (la subdirección, solo de su nivel).
const router = Router();

const NIVELES = ['PRIMARIA', 'SECUNDARIA'];

/** Nivel que se muestra: la subdirección siempre el suyo; la dirección, el que pida en ?nivel= (o todos). */
function nivelDeConsulta(req) {
  const propio = nivelDeAcceso(req.usuario);
  if (propio) return propio;
  return NIVELES.includes(req.query.nivel) ? req.query.nivel : null;
}

/** Año y mes de la consulta: ?periodo=ID manda; si no, ?anio=ID o el año activo con su mes en curso. */
async function anioYPeriodo(req) {
  if (req.query.periodo) {
    const p = await obtenerPeriodo(idSchema.parse(req.query.periodo));
    const anio = await anioDeConsulta({ query: { anio: p.anioId } });
    return { anio, periodo: { id: p.id, anio: p.anio, mes: p.mes } };
  }
  const anio = await anioDeConsulta(req);
  return { anio, periodo: anio ? await periodoActual(anio.id) : null };
}

const promedioDe = (lista) => (lista.length ? Math.round((lista.reduce((s, n) => s + n, 0) / lista.length) * 100) / 100 : null);

/**
 * GET /api/direccion/panel?periodo=ID&nivel= → panel del colegio en un mes (HU-20 y HU-21):
 * totales, zonas, evolución mes a mes y la comparación por aula, grado y curso.
 */
router.get('/panel', async (req, res) => {
  const { anio, periodo } = await anioYPeriodo(req);
  const nivel = nivelDeConsulta(req);
  if (!anio || !periodo) return res.json({ anio: null, periodo: null, nivel, periodos: [], aulas: [] });

  const [{ rows: aulas }, periodos, { rows: evolucion }, { rows: cursos }] = await Promise.all([
    query(
      `SELECT a.id, a.nombre, a.nivel, a.grado, a.seccion, u.nombre AS tutor,
              (SELECT count(*)::int FROM matriculas m WHERE m.aula_id = a.id) AS estudiantes
         FROM aulas a LEFT JOIN usuarios u ON u.id = a.tutor_id
        WHERE a.anio_id = $1 AND ($2::nivel_educativo IS NULL OR a.nivel = $2)
        ORDER BY a.nivel, a.grado, a.seccion`,
      [anio.id, nivel],
    ),
    periodosDelAnio(anio.id),
    // Evolución: promedio y cuántos en Zona Impulso (promedio de 13 o menos) por mes
    query(
      `WITH prom AS (${SQL_PROMEDIOS_EVALUADOS})
       SELECT pe.id, pe.anio, pe.mes, count(p.estudiante_id)::int AS evaluados,
              round(avg(p.promedio), 2)::float AS promedio,
              count(p.estudiante_id) FILTER (WHERE p.promedio <= 13)::int AS en_impulso
         FROM periodos pe
         LEFT JOIN (prom p JOIN aulas a ON a.id = p.aula_id AND ($2::nivel_educativo IS NULL OR a.nivel = $2))
                ON p.periodo_id = pe.id
        WHERE pe.anio_id = $1 AND make_date(pe.anio, pe.mes, 1) <= current_date
        GROUP BY pe.id ORDER BY pe.anio, pe.mes`,
      [anio.id, nivel],
    ),
    // Promedio de cada curso en cada aula del mes
    query(
      `SELECT pc.curso_id AS "cursoId", c.nombre, c.nivel, c.priorizado, pc.aula_id AS "aulaId", a.nombre AS aula,
              u.nombre AS docente, count(*)::int AS evaluados, round(avg(pc.nota)::numeric, 2)::float AS promedio,
              count(*) FILTER (WHERE pc.nota < 10.5)::int AS "enInicio"
         FROM (${SQL_PROMEDIO_CURSOS}) pc
         JOIN aulas a ON a.id = pc.aula_id
         JOIN cursos c ON c.id = pc.curso_id
         LEFT JOIN asignaciones asg ON asg.aula_id = a.id AND asg.curso_id = c.id
         LEFT JOIN usuarios u ON u.id = asg.docente_id
        WHERE pc.periodo_id = $1 AND a.anio_id = $2 AND ($3::nivel_educativo IS NULL OR a.nivel = $3)
        GROUP BY pc.curso_id, c.nombre, c.nivel, c.priorizado, c.id, pc.aula_id, a.nombre, a.grado, a.seccion, u.nombre
        ORDER BY c.nivel, c.priorizado DESC, c.id, a.grado, a.seccion`,
      [periodo.id, anio.id, nivel],
    ),
  ]);

  // Ranking de cada aula: da las zonas (el Top 5 es por aula) y la asistencia de los evaluados
  const filas = await Promise.all(
    aulas.map(async (a) => {
      const { resultado, datos } = await rankingDelMes(a, periodo);
      const evaluados = resultado.ranking;
      const asistencias = datos.filter((d) => d.registro && evaluados.some((e) => e.id === d.id)).map((d) => d.registro.asistencia_pct);
      const mejoras = evaluados.filter((e) => e.mejora != null).map((e) => e.mejora);
      return {
        ...a,
        evaluados: evaluados.length,
        promedio: promedioDe(evaluados.map((e) => e.promedio)),
        mejora: promedioDe(mejoras),
        zonas: { DESTACADA: resultado.resumen.DESTACADA, AVANCE: resultado.resumen.AVANCE, IMPULSO: resultado.resumen.IMPULSO },
        sinRegistro: resultado.resumen.sinRegistro,
        asistenciaPct: asistencias.length ? Math.round(promedioDe(asistencias)) : null,
      };
    }),
  );

  // Por grado: se juntan las secciones (ej. 5.° A y 5.° B de primaria)
  const grados = [];
  for (const n of NIVELES) {
    const delNivel = filas.filter((f) => f.nivel === n);
    for (const grado of [...new Set(delNivel.map((f) => f.grado))]) {
      const secciones = delNivel.filter((f) => f.grado === grado);
      grados.push({ nivel: n, grado, secciones: secciones.map((s) => s.seccion), ...combinarAulas(secciones) });
    }
  }

  // Por curso: el promedio del curso en todas sus aulas, con el detalle de cada aula
  const porCurso = new Map();
  for (const f of cursos) {
    const clave = f.cursoId;
    if (!porCurso.has(clave)) {
      porCurso.set(clave, { id: f.cursoId, nombre: f.nombre, nivel: f.nivel, priorizado: f.priorizado, evaluados: 0, enInicio: 0, suma: 0, aulas: [] });
    }
    const c = porCurso.get(clave);
    c.evaluados += f.evaluados;
    c.enInicio += f.enInicio;
    c.suma += f.promedio * f.evaluados;
    c.aulas.push({ aulaId: f.aulaId, aula: f.aula, docente: f.docente, evaluados: f.evaluados, promedio: f.promedio, enInicio: f.enInicio });
  }
  const listaCursos = [...porCurso.values()].map(({ suma, ...c }) => ({
    ...c,
    promedio: c.evaluados ? Math.round((suma / c.evaluados) * 100) / 100 : null,
  }));

  res.json({
    anio,
    periodo,
    nivel,
    nivelFijo: Boolean(nivelDeAcceso(req.usuario)),
    periodos,
    resumen: combinarAulas(filas),
    evolucion,
    aulas: filas,
    grados,
    cursos: listaCursos,
  });
});

/** Estado del registro de notas de cada curso del año activo (de un docente o de un nivel). */
export async function avanceDeNotas({ anioId, periodoId, hoy, nivel = null, docenteId = null }) {
  const { rows } = await query(
    `SELECT asg.docente_id AS "docenteId", u.nombre AS docente, u.email, a.id AS "aulaId", a.nombre AS aula, a.nivel,
            c.id AS "cursoId", c.nombre AS curso, c.priorizado,
            (SELECT count(*)::int FROM matriculas m WHERE m.aula_id = a.id) AS estudiantes,
            (SELECT max(p.fecha) FROM pruebas p WHERE p.aula_id = a.id AND p.curso_id = c.id AND p.fecha <= $3::date) AS "ultimaFecha",
            (SELECT coalesce(json_agg(json_build_object('id', p.id, 'fecha', p.fecha, 'tema', p.tema,
                       'notas', (SELECT count(*) FROM notas_prueba np WHERE np.prueba_id = p.id)) ORDER BY p.fecha), '[]')
               FROM pruebas p WHERE p.aula_id = a.id AND p.curso_id = c.id AND p.periodo_id = $4) AS evaluaciones
       FROM asignaciones asg
       JOIN aulas a ON a.id = asg.aula_id
       JOIN cursos c ON c.id = asg.curso_id
       JOIN usuarios u ON u.id = asg.docente_id
      WHERE a.anio_id = $1 AND ($2::nivel_educativo IS NULL OR a.nivel = $2) AND ($5::int IS NULL OR asg.docente_id = $5)
      ORDER BY u.nombre, a.nivel, a.grado, a.seccion, c.id`,
    [anioId, nivel, hoy, periodoId, docenteId],
  );
  return rows.map(({ evaluaciones, ...r }) => ({
    ...r,
    evaluacionesMes: evaluaciones.length,
    ...estadoRegistro({ ultimaFecha: r.ultimaFecha, hoy, estudiantes: r.estudiantes, evaluaciones }),
  }));
}

/**
 * GET /api/direccion/avance-notas?nivel= → por profesor, qué cursos tienen las notas al día (HU-22).
 * Atrasado: más de 10 días sin una evaluación nueva. Incompleto: una evaluación del mes con muchos estudiantes sin nota.
 */
router.get('/avance-notas', async (req, res) => {
  const anio = await anioActivo();
  const nivel = nivelDeConsulta(req);
  const periodo = await periodoActual(anio?.id);
  if (!anio || !periodo) return res.json({ anio: null, periodo: null, nivel, hoy: hoyLima(), docentes: [] });
  const hoy = hoyLima();
  const cursos = await avanceDeNotas({ anioId: anio.id, periodoId: periodo.id, hoy, nivel });

  const ORDEN = { SIN_EVALUACIONES: 0, ATRASADO: 1, INCOMPLETO: 2, AL_DIA: 3 };
  const docentes = new Map();
  for (const { docenteId, docente, email, ...c } of cursos) {
    if (!docentes.has(docenteId)) docentes.set(docenteId, { id: docenteId, nombre: docente, email, cursos: [] });
    docentes.get(docenteId).cursos.push(c);
  }
  const lista = [...docentes.values()].map((d) => {
    d.cursos.sort((a, b) => ORDEN[a.estado] - ORDEN[b.estado] || (b.diasSinEvaluar ?? 99) - (a.diasSinEvaluar ?? 99));
    const pendientes = d.cursos.filter((c) => c.estado !== 'AL_DIA').length;
    return { ...d, pendientes, peor: d.cursos[0]?.estado ?? 'AL_DIA' };
  });
  // Primero quien tiene más cursos con atraso
  lista.sort((a, b) => ORDEN[a.peor] - ORDEN[b.peor] || b.pendientes - a.pendientes || a.nombre.localeCompare(b.nombre, 'es'));
  res.json({ anio, periodo, nivel, nivelFijo: Boolean(nivelDeAcceso(req.usuario)), hoy, docentes: lista });
});

// POST /api/direccion/cierre-mensual → cierra a mano los meses terminados que el cron no alcanzó a cerrar (solo dirección)
router.post('/cierre-mensual', async (req, res) => {
  if (req.usuario.rol !== 'DIRECTOR') throw new HttpError(403, 'Solo la dirección cierra los meses');
  const r = await cerrarMesesPendientes({ automatico: false, usuarioId: req.usuario.id });
  req.log.info(r, 'Cierre mensual hecho a mano');
  res.json(r);
});

const auditoriaSchema = z.object({
  aula: idSchema.optional(),
  curso: idSchema.optional(),
  usuario: idSchema.optional(),
  q: z.string().trim().max(60).optional(),
  origen: z.enum(['REGISTRO', 'CORRECCION', 'ELIMINACION']).optional(),
  antes: z.coerce.number().int().positive().optional(), // para "ver más": cambios con id menor
  nivel: z.enum(NIVELES).optional(),
});

const TAM_PAGINA = 50;

/** GET /api/direccion/auditoria?aula=&curso=&usuario=&q=&origen=&antes= → quién cambió qué nota (HU-25), lo más reciente primero. */
router.get('/auditoria', async (req, res) => {
  const f = auditoriaSchema.parse(req.query);
  const nivel = nivelDeConsulta(req);
  const { rows } = await query(
    `SELECT au.id::int AS id, au.creado_en AS "creadoEn", au.origen, au.nota_anterior AS "notaAnterior", au.nota_nueva AS "notaNueva",
            au.fecha_evaluacion AS "fechaEvaluacion", au.tema, au.prueba_id AS "pruebaId", au.correccion_id AS "correccionId",
            a.id AS "aulaId", a.nombre AS aula, a.nivel, c.id AS "cursoId", c.nombre AS curso,
            e.id AS "estudianteId", e.nombres || ' ' || e.apellidos AS estudiante, e.codigo,
            u.id AS "usuarioId", u.nombre AS usuario, u.rol
       FROM auditoria_notas au
       JOIN aulas a ON a.id = au.aula_id
       JOIN cursos c ON c.id = au.curso_id
       JOIN estudiantes e ON e.id = au.estudiante_id
       LEFT JOIN usuarios u ON u.id = au.usuario_id
      WHERE ($1::nivel_educativo IS NULL OR a.nivel = $1)
        AND ($2::int IS NULL OR au.aula_id = $2)
        AND ($3::int IS NULL OR au.curso_id = $3)
        AND ($4::int IS NULL OR au.usuario_id = $4)
        AND ($5::text IS NULL OR lower(e.nombres || ' ' || e.apellidos || ' ' || e.codigo) LIKE '%' || lower($5) || '%')
        AND ($6::origen_cambio_nota IS NULL OR au.origen = $6)
        AND ($7::bigint IS NULL OR au.id < $7)
      ORDER BY au.id DESC
      LIMIT ${TAM_PAGINA + 1}`,
    [nivel, f.aula ?? null, f.curso ?? null, f.usuario ?? null, f.q || null, f.origen ?? null, f.antes ?? null],
  );
  const hayMas = rows.length > TAM_PAGINA;
  const cambios = rows.slice(0, TAM_PAGINA);
  res.json({ nivel, cambios, siguiente: hayMas ? cambios.at(-1).id : null });
});

// GET /api/direccion/auditoria/opciones → aulas, cursos y personas para los filtros de la auditoría
router.get('/auditoria/opciones', async (req, res) => {
  const nivel = nivelDeConsulta(req);
  const anio = await anioActivo();
  if (!anio) throw new HttpError(409, 'No hay un año escolar activo');
  const [aulas, cursos, usuarios] = await Promise.all([
    query(
      `SELECT id, nombre, nivel FROM aulas WHERE anio_id = $1 AND ($2::nivel_educativo IS NULL OR nivel = $2)
        ORDER BY nivel, grado, seccion`,
      [anio.id, nivel],
    ),
    query('SELECT id, nombre, nivel FROM cursos WHERE ($1::nivel_educativo IS NULL OR nivel = $1) ORDER BY nivel, priorizado DESC, id', [nivel]),
    query(
      `SELECT DISTINCT u.id, u.nombre FROM auditoria_notas au JOIN usuarios u ON u.id = au.usuario_id JOIN aulas a ON a.id = au.aula_id
        WHERE $1::nivel_educativo IS NULL OR a.nivel = $1 ORDER BY u.nombre`,
      [nivel],
    ),
  ]);
  res.json({ aulas: aulas.rows, cursos: cursos.rows, usuarios: usuarios.rows });
});

export default router;
