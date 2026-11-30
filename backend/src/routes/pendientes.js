import { Router } from 'express';
import { query } from '../db.js';
import { nivelDeAcceso } from '../middleware/auth.js';
import { anioActivo, hoyLima, periodoActual } from '../services/anio.js';
import { SQL_PROMEDIO_CURSOS } from '../services/datosAula.js';
import { pendientesDeCierre } from '../services/cierre.js';
import { nombreMesCorto } from '../services/automatizacion.js';
import { avanceDeNotas } from './direccion.js';
import { beneficiosDelAula } from './beneficios.js';
import { alertasDelAula, mentoriasDelAula } from './tutoria.js';
import { solicitudesVisibles } from './solicitudes.js';

// Pendientes de cada rol en el inicio (HU-32): lo que hay por hacer, con un enlace para resolverlo.
const router = Router();

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const esDiaDeClase = (fecha) => {
  const dia = new Date(`${fecha}T12:00:00Z`).getUTCDay();
  return dia >= 1 && dia <= 5;
};

async function deDireccion(usuario, anio, periodo, hoy) {
  const nivel = nivelDeAcceso(usuario);
  const items = [];
  const [{ rows: corr }, solicitudes, cursos] = await Promise.all([
    query(
      `SELECT count(*)::int AS n FROM correcciones co JOIN pruebas p ON p.id = co.prueba_id JOIN aulas a ON a.id = p.aula_id
        WHERE co.estado = 'PENDIENTE' AND ($1::nivel_educativo IS NULL OR a.nivel = $1)`,
      [nivel],
    ),
    solicitudesVisibles(usuario),
    avanceDeNotas({ anioId: anio.id, periodoId: periodo.id, hoy, nivel }),
  ]);
  if (usuario.rol === 'DIRECTOR') {
    const { pendientes } = await pendientesDeCierre(hoy);
    if (pendientes.length) {
      items.push({
        clave: 'cierre',
        urgente: true,
        texto: `El cierre automático de ${pendientes.map((p) => nombreMesCorto(p.periodo)).join(' y ')} no se hizo: ciérralo para guardar su ranking`,
        accion: 'CERRAR_MESES',
      });
    }
  }
  if (corr[0].n) items.push({ clave: 'correcciones', texto: `${plural(corr[0].n, 'corrección de nota', 'correcciones de notas')} por decidir`, enlace: '/admin/correcciones' });
  if (solicitudes.length) items.push({ clave: 'claves', texto: `${plural(solicitudes.length, 'persona pidió', 'personas pidieron')} una contraseña nueva`, enlace: '/claves' });
  const atrasados = cursos.filter((c) => c.estado === 'ATRASADO' || c.estado === 'SIN_EVALUACIONES');
  const profesores = new Set(atrasados.map((c) => c.docenteId)).size;
  if (atrasados.length) {
    items.push({
      clave: 'atrasos',
      texto: `${plural(atrasados.length, 'curso', 'cursos')} con notas atrasadas (${plural(profesores, 'profesor', 'profesores')})`,
      enlace: '/avance-notas',
    });
  }
  return items;
}

async function deTutor(usuario, anio, periodo, hoy) {
  const { rows: aulas } = await query(
    `SELECT a.id, a.nombre, a.nivel, a.grado, a.anio_id, an.estado AS anio_estado,
            (SELECT count(*)::int FROM matriculas m WHERE m.aula_id = a.id) AS estudiantes,
            (SELECT count(*)::int FROM registros_mensuales r JOIN matriculas m ON m.estudiante_id = r.estudiante_id
              WHERE m.aula_id = a.id AND r.periodo_id = $3) AS registrados,
            (SELECT count(*)::int FROM asistencias s WHERE s.aula_id = a.id AND s.fecha = $4::date) AS "asistenciaHoy",
            (SELECT count(*)::int FROM observaciones o WHERE o.aula_id = a.id AND o.leida_en IS NULL) AS observaciones
       FROM aulas a JOIN anios_escolares an ON an.id = a.anio_id
      WHERE a.anio_id = $1 AND a.tutor_id = $2 ORDER BY a.nivel, a.grado, a.seccion`,
    [anio.id, usuario.id, periodo.id, hoy],
  );
  const items = [];
  const mes = `?periodo=${periodo.id}`;
  for (const a of aulas) {
    const sufijo = aulas.length > 1 ? ` en ${a.nombre}` : '';
    const [beneficios, { alertas }, mentorias] = await Promise.all([
      beneficiosDelAula(a, periodo),
      alertasDelAula(a, periodo),
      mentoriasDelAula(a.id, hoy),
    ]);
    if (esDiaDeClase(hoy) && a.asistenciaHoy === 0) {
      items.push({ clave: `asistencia-${a.id}`, texto: `Pasar la asistencia de hoy${sufijo}`, enlace: '/asistencia' });
    }
    const sinAtender = alertas.filter((x) => !x.atendida);
    if (sinAtender.length) {
      items.push({
        clave: `alertas-${a.id}`,
        urgente: true,
        texto: `${plural(sinAtender.length, 'alerta temprana', 'alertas tempranas')} por atender${sufijo}`,
        enlace: `/aulas/${a.id}/alertas${mes}`,
      });
    }
    const faltan = a.estudiantes - a.registrados;
    if (faltan > 0) {
      items.push({ clave: `habitos-${a.id}`, texto: `Hábitos de ${plural(faltan, 'estudiante', 'estudiantes')} por registrar${sufijo}`, enlace: `/aulas/${a.id}/registro${mes}` });
    }
    if (beneficios.resumen.propuestos) {
      items.push({ clave: `beneficios-${a.id}`, texto: `${plural(beneficios.resumen.propuestos, 'beneficio propuesto', 'beneficios propuestos')} por revisar${sufijo}`, enlace: `/aulas/${a.id}/beneficios${mes}` });
    }
    if (a.observaciones) {
      items.push({ clave: `obs-${a.id}`, texto: `${plural(a.observaciones, 'observación', 'observaciones')} de profesores sin leer${sufijo}`, enlace: `/aulas/${a.id}/observaciones` });
    }
    const sinSesion = mentorias.filter((m) => m.seguimiento === 'ATRASADA' || m.seguimiento === 'SIN_SESIONES');
    if (sinSesion.length) {
      items.push({ clave: `mentorias-${a.id}`, texto: `${plural(sinSesion.length, 'mentoría', 'mentorías')} sin sesión en más de 10 días${sufijo}`, enlace: `/aulas/${a.id}/mentorias` });
    }
  }
  if (aulas.length) {
    const solicitudes = await solicitudesVisibles(usuario);
    if (solicitudes.length) items.push({ clave: 'claves', texto: `${plural(solicitudes.length, 'persona de tu aula pidió', 'personas de tu aula pidieron')} una contraseña nueva`, enlace: '/claves' });
  }
  return items;
}

async function deDocente(usuario, anio, periodo, hoy) {
  const [cursos, { rows: urgentes }] = await Promise.all([
    avanceDeNotas({ anioId: anio.id, periodoId: periodo.id, hoy, docenteId: usuario.id }),
    query(
      `SELECT count(*)::int AS n FROM (${SQL_PROMEDIO_CURSOS}) pc
         JOIN asignaciones asg ON asg.aula_id = pc.aula_id AND asg.curso_id = pc.curso_id AND asg.docente_id = $1
        WHERE pc.periodo_id = $2 AND pc.nota < 10.5`,
      [usuario.id, periodo.id],
    ),
  ]);
  const items = [];
  for (const c of cursos.filter((x) => x.estado !== 'AL_DIA')) {
    const texto =
      c.estado === 'INCOMPLETO'
        ? `${c.curso} en ${c.aula}: una evaluación tiene muchos estudiantes sin nota`
        : c.ultimaFecha
          ? `${c.curso} en ${c.aula}: ${c.diasSinEvaluar} días sin una evaluación nueva`
          : `${c.curso} en ${c.aula}: todavía sin evaluaciones`;
    items.push({ clave: `curso-${c.aulaId}-${c.cursoId}`, urgente: c.estado !== 'INCOMPLETO', texto, enlace: `/cursos/${c.aulaId}/${c.cursoId}` });
  }
  if (urgentes[0].n) {
    items.push({ clave: 'refuerzo', texto: `${plural(urgentes[0].n, 'estudiante tiene', 'estudiantes tienen')} promedio en inicio (C) en tus cursos`, enlace: '/reforzamiento' });
  }
  return items;
}

async function deEstudiante(usuario, periodo) {
  const { rows } = await query(
    `SELECT e.id,
            (SELECT count(*)::int FROM metas mt WHERE mt.estudiante_id = e.id AND mt.periodo_id = $2 AND mt.estado = 'EN_CURSO') AS metas
       FROM estudiantes e WHERE e.usuario_id = $1`,
    [usuario.id, periodo.id],
  );
  const items = [];
  if (rows[0]?.metas) items.push({ clave: 'metas', texto: `${plural(rows[0].metas, 'impulso', 'impulsos')} en curso este mes`, enlace: '/mis-beneficios', boton: 'Ver' });
  return items;
}

async function deFamilia(usuario, periodo) {
  const { rows } = await query(
    `SELECT e.id, e.nombres,
            (SELECT count(*)::int FROM metas mt WHERE mt.estudiante_id = e.id AND mt.periodo_id = $2 AND mt.estado = 'EN_CURSO') AS metas,
            (SELECT count(*)::int FROM mensajes ms JOIN matriculas m ON m.aula_id = ms.aula_id AND m.estudiante_id = e.id
              WHERE (ms.estudiante_id IS NULL OR ms.estudiante_id = e.id)
                AND NOT EXISTS (SELECT 1 FROM mensajes_leidos l WHERE l.mensaje_id = ms.id AND l.usuario_id = $1)) AS "sinLeer"
       FROM vinculos_familia v JOIN estudiantes e ON e.id = v.estudiante_id
      WHERE v.apoderado_id = $1 ORDER BY e.nombres`,
    [usuario.id, periodo.id],
  );
  const items = [];
  const sinLeer = rows.reduce((s, h) => s + h.sinLeer, 0);
  if (sinLeer) items.push({ clave: 'mensajes', texto: `${plural(sinLeer, 'mensaje', 'mensajes')} del colegio sin leer`, enlace: '/mensajes', boton: 'Leer' });
  for (const h of rows.filter((x) => x.metas)) {
    items.push({ clave: `metas-${h.id}`, texto: `${h.nombres.split(' ')[0]} tiene ${plural(h.metas, 'impulso', 'impulsos')} este mes: mira cómo ayudar en casa`, enlace: `/familia/${h.id}`, boton: 'Ver' });
  }
  return items;
}

// GET /api/pendientes → lista de lo que el usuario tiene por hacer
router.get('/', async (req, res) => {
  const u = req.usuario;
  const anio = await anioActivo();
  const periodo = await periodoActual(anio?.id);
  if (!anio || !periodo) return res.json({ pendientes: [] });
  const hoy = hoyLima();
  let items = [];
  if (u.rol === 'DIRECTOR' || u.rol === 'SUBDIRECTOR') items = await deDireccion(u, anio, periodo, hoy);
  else if (u.rol === 'DOCENTE') items = [...(await deTutor(u, anio, periodo, hoy)), ...(await deDocente(u, anio, periodo, hoy))];
  else if (u.rol === 'ESTUDIANTE') items = await deEstudiante(u, periodo);
  else if (u.rol === 'APODERADO') items = await deFamilia(u, periodo);
  // Lo urgente primero
  items.sort((a, b) => Number(Boolean(b.urgente)) - Number(Boolean(a.urgente)));
  res.json({ hoy, periodo, pendientes: items });
});

export default router;
