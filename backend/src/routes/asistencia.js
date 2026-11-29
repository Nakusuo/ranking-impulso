import { Router } from 'express';
import { query, transaccion } from '../db.js';
import { HttpError, noEncontrado } from '../errors.js';
import { asistenciaSchema, idSchema } from '../validacion.js';
import { nivelDeAcceso, veNivel } from '../middleware/auth.js';
import { anioActivo, hoyLima, exigirAnioAbierto, exigirTramoAbierto, periodoDeFecha, tramoDelPeriodo } from '../services/anio.js';

// Asistencia diaria por aula: la pasa el tutor, cualquier profesor que dicta en el aula o la dirección.
const router = Router();

/** El aula con permiso para pasar asistencia. */
async function aulaParaAsistencia(aulaId, usuario) {
  const { rows } = await query(
    `SELECT a.id, a.nombre, a.nivel, a.anio_id, an.estado AS anio_estado, a.tutor_id,
            EXISTS (SELECT 1 FROM asignaciones asg WHERE asg.aula_id = a.id AND asg.docente_id = $2) AS dicta
       FROM aulas a JOIN anios_escolares an ON an.id = a.anio_id WHERE a.id = $1`,
    [aulaId, usuario.id],
  );
  const aula = rows[0];
  if (!aula) throw noEncontrado('Aula');
  if (!veNivel(usuario, aula.nivel) && aula.tutor_id !== usuario.id && !aula.dicta) {
    throw new HttpError(403, 'Solo el tutor o un profesor del aula pueden pasar su asistencia');
  }
  return aula;
}


// GET /api/asistencia/aulas → aulas del año activo donde el usuario puede pasar asistencia
router.get('/asistencia/aulas', async (req, res) => {
  const anio = await anioActivo();
  if (!anio) return res.json({ hoy: hoyLima(), aulas: [] });
  const { rows } = await query(
    `SELECT a.id, a.nombre, a.nivel, (a.tutor_id = $2) AS "esTutor",
            (SELECT count(*)::int FROM matriculas m WHERE m.aula_id = a.id) AS estudiantes,
            (SELECT count(*)::int FROM asistencias s WHERE s.aula_id = a.id AND s.fecha = $3::date) AS "registradosHoy"
       FROM aulas a
      WHERE a.anio_id = $1
        AND (($4::boolean AND ($5::nivel_educativo IS NULL OR a.nivel = $5)) OR a.tutor_id = $2 OR EXISTS (SELECT 1 FROM asignaciones asg WHERE asg.aula_id = a.id AND asg.docente_id = $2))
      ORDER BY (a.tutor_id = $2) DESC, a.nivel, a.grado, a.seccion`,
    [anio.id, req.usuario.id, hoyLima(), ['DIRECTOR', 'SUBDIRECTOR'].includes(req.usuario.rol), nivelDeAcceso(req.usuario)],
  );
  res.json({ hoy: hoyLima(), aulas: rows });
});

// GET /api/asistencia?aula=&fecha= → estado de cada estudiante ese día (null si aún no se registra)
router.get('/asistencia', async (req, res) => {
  const aula = await aulaParaAsistencia(idSchema.parse(req.query.aula), req.usuario);
  const fecha = String(req.query.fecha ?? hoyLima());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new HttpError(400, 'Fecha inválida');
  const periodo = await periodoDeFecha(aula.anio_id, fecha);
  if (!periodo) throw new HttpError(400, 'Esa fecha está fuera de los meses del año escolar');
  const tramo = await tramoDelPeriodo(periodo.id);
  const { rows } = await query(
    `SELECT e.id, e.nombres, e.apellidos, e.codigo, s.estado, u.nombre AS "registradoPor"
       FROM estudiantes e
       JOIN matriculas m ON m.estudiante_id = e.id
       LEFT JOIN asistencias s ON s.estudiante_id = e.id AND s.fecha = $2::date
       LEFT JOIN usuarios u ON u.id = s.registrado_por
      WHERE m.aula_id = $1 ORDER BY e.apellidos, e.nombres`,
    [aula.id, fecha],
  );
  res.json({
    aula: { id: aula.id, nombre: aula.nombre, nivel: aula.nivel },
    fecha,
    hoy: hoyLima(),
    soloLectura: aula.anio_estado === 'CERRADO' || !!tramo?.cerrado || fecha > hoyLima(),
    motivoSoloLectura:
      aula.anio_estado === 'CERRADO'
        ? 'El año escolar está cerrado.'
        : tramo?.cerrado
          ? 'Ese bimestre ya está cerrado.'
          : fecha > hoyLima()
            ? 'No se puede registrar asistencia de días que aún no llegan.'
            : null,
    estudiantes: rows,
  });
});

// PUT /api/asistencia → guarda la asistencia del día (todo el salón o solo algunos)
router.put('/asistencia', async (req, res) => {
  const d = asistenciaSchema.parse(req.body);
  const aula = await aulaParaAsistencia(d.aulaId, req.usuario);
  exigirAnioAbierto(aula.anio_estado);
  if (d.fecha > hoyLima()) throw new HttpError(400, 'No se puede registrar asistencia de días que aún no llegan');
  const periodo = await periodoDeFecha(aula.anio_id, d.fecha);
  if (!periodo) throw new HttpError(400, 'Esa fecha está fuera de los meses del año escolar');
  await exigirTramoAbierto(periodo.id, 'su asistencia ya no se puede cambiar');
  const ids = d.registros.map((r) => r.estudianteId);
  const { rows } = await query('SELECT count(*)::int AS n FROM matriculas WHERE aula_id = $1 AND estudiante_id = ANY($2::int[])', [aula.id, ids]);
  if (rows[0].n !== new Set(ids).size) throw new HttpError(400, 'Hay estudiantes que no pertenecen al aula');
  await transaccion(async (client) => {
    await client.query(
      `INSERT INTO asistencias (estudiante_id, aula_id, fecha, estado, registrado_por)
       SELECT e, $1, $2::date, s::estado_asistencia, $3 FROM unnest($4::int[], $5::text[]) AS t(e, s)
       ON CONFLICT (estudiante_id, fecha)
       DO UPDATE SET estado = EXCLUDED.estado, registrado_por = EXCLUDED.registrado_por, aula_id = EXCLUDED.aula_id, actualizado_en = now()`,
      [aula.id, d.fecha, req.usuario.id, ids, d.registros.map((r) => r.estado)],
    );
  });
  req.log.info({ aulaId: aula.id, fecha: d.fecha, cantidad: ids.length }, 'Asistencia registrada');
  res.json({ ok: true, guardados: ids.length });
});

export default router;
