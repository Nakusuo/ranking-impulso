import { Router } from 'express';
import { z } from 'zod';
import { query, transaccion } from '../db.js';
import { HttpError, noEncontrado } from '../errors.js';
import { idParam, idSchema } from '../validacion.js';
import { anioActivo, anioDeConsulta, exigirAnioAbierto, obtenerAnio } from '../services/anio.js';
import { aulaDestino, dividirEnTramos, resultadoPorDefecto, validarTramos } from '../services/escolar.js';
import { generarPassword, hashPassword } from '../services/cuentas.js';
import { auditarNotas, notasActuales } from '../services/auditoria.js';
import { nivelDeAcceso, veNivel } from '../middleware/auth.js';

// Administración del colegio: solo la dirección (las correcciones también la subdirección, de su nivel).
const router = Router();

const mes = z.coerce.number().int().min(1, 'Mes de 1 a 12').max(12, 'Mes de 1 a 12');
const nivel = z.enum(['PRIMARIA', 'SECUNDARIA'], { error: 'Nivel inválido' });
const textoOpcional = (max) => z.string().trim().max(max).optional().nullable().transform((v) => v || null);

/* ---------- Datos del colegio ---------- */

const colegioSchema = z.object({
  nombre: z.string().trim().min(3, 'Mínimo 3 caracteres').max(120),
  codigoModular: textoOpcional(20),
  ugel: textoOpcional(80),
  direccion: textoOpcional(160),
  dominioCorreo: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/, 'Dominio inválido, por ejemplo micolegio.edu.pe'),
  tienePrimaria: z.boolean(),
  tieneSecundaria: z.boolean(),
}).refine((c) => c.tienePrimaria || c.tieneSecundaria, { message: 'Elige al menos un nivel', path: ['tienePrimaria'] });

const COLUMNAS_COLEGIO = `nombre, codigo_modular AS "codigoModular", ugel, direccion, dominio_correo AS "dominioCorreo",
  tiene_primaria AS "tienePrimaria", tiene_secundaria AS "tieneSecundaria"`;

router.get('/colegio', async (req, res) => {
  const { rows } = await query(`SELECT ${COLUMNAS_COLEGIO} FROM colegio WHERE id = 1`);
  res.json(rows[0] ?? null);
});

router.put('/colegio', async (req, res) => {
  const c = colegioSchema.parse(req.body);
  const { rows } = await query(
    `INSERT INTO colegio (id, nombre, codigo_modular, ugel, direccion, dominio_correo, tiene_primaria, tiene_secundaria)
     VALUES (1, $1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, codigo_modular = EXCLUDED.codigo_modular, ugel = EXCLUDED.ugel,
       direccion = EXCLUDED.direccion, dominio_correo = EXCLUDED.dominio_correo,
       tiene_primaria = EXCLUDED.tiene_primaria, tiene_secundaria = EXCLUDED.tiene_secundaria
     RETURNING ${COLUMNAS_COLEGIO}`,
    [c.nombre, c.codigoModular, c.ugel, c.direccion, c.dominioCorreo, c.tienePrimaria, c.tieneSecundaria],
  );
  req.log.info('Datos del colegio actualizados');
  res.json(rows[0]);
});

/* ---------- Años escolares, bimestres y trimestres ---------- */

const tramoSchema = z.object({ numero: z.coerce.number().int().min(1).max(4), mesInicio: mes, mesFin: mes });

const anioCrearSchema = z
  .object({
    anio: z.coerce.number().int().min(2020, 'Año inválido').max(2100, 'Año inválido'),
    mesInicio: mes,
    mesFin: mes,
    tipoTramo: z.enum(['BIMESTRE', 'TRIMESTRE']),
    copiarDeAnioId: idSchema.optional().nullable(),
  })
  .refine((a) => a.mesFin >= a.mesInicio, { message: 'El año debe terminar después de empezar', path: ['mesFin'] });

const anioEditarSchema = z.object({
  mesInicio: mes,
  mesFin: mes,
  tipoTramo: z.enum(['BIMESTRE', 'TRIMESTRE']),
  tramos: z.array(tramoSchema).optional(),
});

async function tramosDelAnioAdmin(anioId) {
  const { rows } = await query(
    'SELECT numero, mes_inicio AS "mesInicio", mes_fin AS "mesFin", cerrado FROM tramos WHERE anio_id = $1 ORDER BY numero',
    [anioId],
  );
  return rows;
}

async function guardarTramos(client, anioId, tramos) {
  await client.query('DELETE FROM tramos WHERE anio_id = $1', [anioId]);
  for (const t of tramos) {
    await client.query('INSERT INTO tramos (anio_id, numero, mes_inicio, mes_fin) VALUES ($1, $2, $3, $4)', [
      anioId, t.numero, t.mesInicio, t.mesFin,
    ]);
  }
}

function tramosValidos(d) {
  const tramos = d.tramos?.length ? d.tramos : dividirEnTramos(d.mesInicio, d.mesFin, d.tipoTramo);
  const cantidad = d.tipoTramo === 'BIMESTRE' ? 4 : 3;
  if (tramos.length !== cantidad) throw new HttpError(400, `Deben ser ${cantidad} ${d.tipoTramo === 'BIMESTRE' ? 'bimestres' : 'trimestres'}`);
  const problema = validarTramos(tramos, d.mesInicio, d.mesFin);
  if (problema) throw new HttpError(400, problema);
  return tramos;
}

// GET /api/admin/anios → todos los años, del más reciente al más antiguo
router.get('/anios', async (req, res) => {
  const { rows } = await query(
    `SELECT an.id, an.anio, an.mes_inicio AS "mesInicio", an.mes_fin AS "mesFin", an.tipo_tramo AS "tipoTramo", an.estado,
            (SELECT count(*)::int FROM aulas a WHERE a.anio_id = an.id) AS aulas,
            (SELECT count(*)::int FROM matriculas m WHERE m.anio_id = an.id) AS estudiantes
       FROM anios_escolares an ORDER BY an.anio DESC`,
  );
  for (const a of rows) a.tramos = await tramosDelAnioAdmin(a.id);
  res.json(rows);
});

// POST /api/admin/anios → nuevo año escolar (en preparación; el primero queda activo).
// Con copiarDeAnioId copia las aulas, sus tutores y los profesores de cada curso.
router.post('/anios', async (req, res) => {
  const d = anioCrearSchema.parse(req.body);
  let tramos;
  try {
    tramos = tramosValidos(d);
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, err.message);
  }
  const activo = await anioActivo();
  const { rows: enPreparacion } = await query("SELECT anio FROM anios_escolares WHERE estado = 'PREPARACION'");
  if (activo && enPreparacion.length) {
    throw new HttpError(409, `Ya estás preparando el año ${enPreparacion[0].anio}. Actívalo o elimínalo antes de crear otro.`);
  }
  if (activo && d.anio <= activo.anio) throw new HttpError(400, `El año nuevo debe ser posterior a ${activo.anio}`);

  const creado = await transaccion(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO anios_escolares (anio, mes_inicio, mes_fin, tipo_tramo, estado) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [d.anio, d.mesInicio, d.mesFin, d.tipoTramo, activo ? 'PREPARACION' : 'ACTIVO'],
    );
    const anioId = rows[0].id;
    await client.query(
      'INSERT INTO periodos (anio_id, anio, mes) SELECT $1, $2, m FROM generate_series($3::int, $4::int) AS m',
      [anioId, d.anio, d.mesInicio, d.mesFin],
    );
    await guardarTramos(client, anioId, tramos);
    let aulasCopiadas = 0;
    if (d.copiarDeAnioId) {
      const { rows: aulas } = await client.query(
        `INSERT INTO aulas (anio_id, nivel, grado, seccion, tutor_id)
         SELECT $1, a.nivel, a.grado, a.seccion, CASE WHEN u.activo THEN a.tutor_id END
           FROM aulas a LEFT JOIN usuarios u ON u.id = a.tutor_id WHERE a.anio_id = $2
         RETURNING id`,
        [anioId, d.copiarDeAnioId],
      );
      aulasCopiadas = aulas.length;
      await client.query(
        `INSERT INTO asignaciones (docente_id, aula_id, curso_id)
         SELECT asg.docente_id, nueva.id, asg.curso_id
           FROM asignaciones asg
           JOIN aulas vieja ON vieja.id = asg.aula_id AND vieja.anio_id = $2
           JOIN aulas nueva ON nueva.anio_id = $1 AND nueva.nivel = vieja.nivel AND nueva.grado = vieja.grado AND nueva.seccion = vieja.seccion
           JOIN usuarios u ON u.id = asg.docente_id AND u.activo
           JOIN cursos c ON c.id = asg.curso_id AND c.activo`,
        [anioId, d.copiarDeAnioId],
      );
    }
    return { id: anioId, aulasCopiadas };
  });
  req.log.info({ anio: d.anio, ...creado }, 'Año escolar creado');
  res.status(201).json({ ...(await obtenerAnio(creado.id)), aulasCopiadas: creado.aulasCopiadas });
});

// PUT /api/admin/anios/:id → meses (solo en preparación) y bimestres o trimestres
router.put('/anios/:id', async (req, res) => {
  const anio = await obtenerAnio(idParam(req));
  exigirAnioAbierto(anio.estado);
  const d = anioEditarSchema.parse(req.body);
  if (anio.estado !== 'PREPARACION' && (d.mesInicio !== anio.mesInicio || d.mesFin !== anio.mesFin)) {
    throw new HttpError(409, 'Los meses de un año en curso ya no se pueden cambiar; solo sus bimestres o trimestres');
  }
  if (d.mesFin < d.mesInicio) throw new HttpError(400, 'El año debe terminar después de empezar');
  let tramos;
  try {
    tramos = tramosValidos(d);
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, err.message);
  }
  const cerrados = (await tramosDelAnioAdmin(anio.id)).filter((t) => t.cerrado);
  if (cerrados.length) throw new HttpError(409, 'Ya hay tramos cerrados: no se pueden cambiar');
  await transaccion(async (client) => {
    await client.query('UPDATE anios_escolares SET mes_inicio = $1, mes_fin = $2, tipo_tramo = $3 WHERE id = $4', [
      d.mesInicio, d.mesFin, d.tipoTramo, anio.id,
    ]);
    if (anio.estado === 'PREPARACION') {
      await client.query('DELETE FROM periodos WHERE anio_id = $1', [anio.id]);
      await client.query(
        'INSERT INTO periodos (anio_id, anio, mes) SELECT $1, $2, m FROM generate_series($3::int, $4::int) AS m',
        [anio.id, anio.anio, d.mesInicio, d.mesFin],
      );
    }
    await guardarTramos(client, anio.id, tramos);
  });
  res.json({ ...(await obtenerAnio(anio.id)), tramos: await tramosDelAnioAdmin(anio.id) });
});

// DELETE /api/admin/anios/:id → solo un año en preparación (se borran sus aulas y matrículas)
router.delete('/anios/:id', async (req, res) => {
  const anio = await obtenerAnio(idParam(req));
  if (anio.estado !== 'PREPARACION') throw new HttpError(409, 'Solo se puede eliminar un año que aún está en preparación');
  const { rows } = await query(
    'SELECT count(*)::int AS n FROM pruebas p JOIN aulas a ON a.id = p.aula_id WHERE a.anio_id = $1',
    [anio.id],
  );
  if (rows[0].n) throw new HttpError(409, 'El año ya tiene pruebas registradas');
  await transaccion(async (client) => {
    await client.query('DELETE FROM matriculas WHERE anio_id = $1', [anio.id]);
    await client.query('DELETE FROM aulas WHERE anio_id = $1', [anio.id]);
    await client.query('DELETE FROM anios_escolares WHERE id = $1', [anio.id]);
  });
  req.log.info({ anio: anio.anio }, 'Año en preparación eliminado');
  res.status(204).end();
});

/* ---------- Cierre del año: promoción de estudiantes ---------- */

async function anioEnPreparacion(id) {
  const nuevo = await obtenerAnio(id);
  if (nuevo.estado !== 'PREPARACION') throw new HttpError(409, 'Ese año no está en preparación');
  const actual = await anioActivo();
  if (!actual) throw new HttpError(409, 'No hay un año activo que cerrar');
  return { nuevo, actual };
}

// GET /api/admin/anios/:id/promocion → estudiantes del año activo con el resultado y el aula propuestos
router.get('/anios/:id/promocion', async (req, res) => {
  const { nuevo, actual } = await anioEnPreparacion(idParam(req));
  const [{ rows: estudiantes }, { rows: aulasNuevas }, { rows: yaMatriculados }] = await Promise.all([
    query(
      `SELECT e.id, e.nombres, e.apellidos, e.codigo, m.resultado,
              a.id AS "aulaId", a.nombre AS aula, a.nivel, a.grado, a.seccion
         FROM matriculas m JOIN estudiantes e ON e.id = m.estudiante_id JOIN aulas a ON a.id = m.aula_id
        WHERE m.anio_id = $1 ORDER BY a.nivel, a.grado, a.seccion, e.apellidos, e.nombres`,
      [actual.id],
    ),
    query('SELECT id, nombre, nivel, grado, seccion FROM aulas WHERE anio_id = $1 ORDER BY nivel, grado, seccion', [nuevo.id]),
    query('SELECT estudiante_id, aula_id FROM matriculas WHERE anio_id = $1', [nuevo.id]),
  ]);
  const destinoGuardado = new Map(yaMatriculados.map((m) => [m.estudiante_id, m.aula_id]));
  res.json({
    anioActual: actual,
    anioNuevo: nuevo,
    aulasNuevas,
    estudiantes: estudiantes.map((e) => {
      const resultado = e.resultado ?? resultadoPorDefecto(e.nivel, e.grado);
      return {
        id: e.id,
        nombres: e.nombres,
        apellidos: e.apellidos,
        codigo: e.codigo,
        aulaActual: { id: e.aulaId, nombre: e.aula, nivel: e.nivel, grado: e.grado },
        resultado,
        aulaDestinoId: destinoGuardado.get(e.id) ?? aulaDestino(e, resultado, aulasNuevas),
        guardado: e.resultado != null,
      };
    }),
  });
});

const promocionSchema = z.object({
  decisiones: z
    .array(
      z.object({
        estudianteId: idSchema,
        resultado: z.enum(['PROMOVIDO', 'REPITE', 'RETIRADO', 'EGRESADO']),
        aulaDestinoId: idSchema.nullable(),
      }),
    )
    .min(1)
    .max(3000),
});

// PUT /api/admin/anios/:id/promocion → guarda el resultado de cada estudiante y lo matricula en el año nuevo
router.put('/anios/:id/promocion', async (req, res) => {
  const { nuevo, actual } = await anioEnPreparacion(idParam(req));
  const { decisiones } = promocionSchema.parse(req.body);
  const [{ rows: aulas }, { rows: matriculados }] = await Promise.all([
    query('SELECT id FROM aulas WHERE anio_id = $1', [nuevo.id]),
    query('SELECT estudiante_id FROM matriculas WHERE anio_id = $1', [actual.id]),
  ]);
  const aulasNuevas = new Set(aulas.map((a) => a.id));
  const delAnio = new Set(matriculados.map((m) => m.estudiante_id));
  const problemas = [];
  for (const d of decisiones) {
    const sigue = d.resultado === 'PROMOVIDO' || d.resultado === 'REPITE';
    if (!delAnio.has(d.estudianteId)) problemas.push({ estudianteId: d.estudianteId, mensaje: 'No está matriculado este año' });
    else if (sigue && !d.aulaDestinoId) problemas.push({ estudianteId: d.estudianteId, mensaje: 'Elige el aula del año nuevo' });
    else if (sigue && !aulasNuevas.has(d.aulaDestinoId)) problemas.push({ estudianteId: d.estudianteId, mensaje: 'El aula no es del año nuevo' });
  }
  if (problemas.length) throw new HttpError(400, 'Revisa los estudiantes marcados', problemas);

  await transaccion(async (client) => {
    for (const d of decisiones) {
      const sigue = d.resultado === 'PROMOVIDO' || d.resultado === 'REPITE';
      await client.query('UPDATE matriculas SET resultado = $1 WHERE estudiante_id = $2 AND anio_id = $3', [d.resultado, d.estudianteId, actual.id]);
      await client.query('DELETE FROM matriculas WHERE estudiante_id = $1 AND anio_id = $2', [d.estudianteId, nuevo.id]);
      if (sigue) {
        await client.query('INSERT INTO matriculas (estudiante_id, aula_id, anio_id) VALUES ($1, $2, $3)', [d.estudianteId, d.aulaDestinoId, nuevo.id]);
      }
      const estado = sigue ? 'ACTIVO' : d.resultado;
      const { rows } = await client.query('UPDATE estudiantes SET estado = $1 WHERE id = $2 RETURNING usuario_id', [estado, d.estudianteId]);
      // Quien se retira ya no entra al portal; quien egresa conserva el acceso a su historial
      if (rows[0]?.usuario_id) await client.query('UPDATE usuarios SET activo = $1 WHERE id = $2', [estado !== 'RETIRADO', rows[0].usuario_id]);
    }
  });
  req.log.info({ anioNuevo: nuevo.anio, cantidad: decisiones.length }, 'Promoción de estudiantes guardada');
  res.json({ ok: true, guardados: decisiones.length });
});

// POST /api/admin/anios/:id/activar → cierra el año actual y empieza el nuevo
router.post('/anios/:id/activar', async (req, res) => {
  const nuevo = await obtenerAnio(idParam(req));
  if (nuevo.estado !== 'PREPARACION') throw new HttpError(409, 'Ese año no está en preparación');
  const actual = await anioActivo();
  if (actual) {
    const { rows } = await query('SELECT count(*)::int AS n FROM matriculas WHERE anio_id = $1 AND resultado IS NULL', [actual.id]);
    if (rows[0].n && !req.body?.forzar) {
      throw new HttpError(409, `Faltan ${rows[0].n} estudiantes sin resultado del año ${actual.anio}`, { pendientes: rows[0].n });
    }
  }
  await transaccion(async (client) => {
    if (actual) await client.query("UPDATE anios_escolares SET estado = 'CERRADO' WHERE id = $1", [actual.id]);
    await client.query("UPDATE anios_escolares SET estado = 'ACTIVO' WHERE id = $1", [nuevo.id]);
  });
  req.log.info({ anioCerrado: actual?.anio, anioActivo: nuevo.anio }, 'Cambio de año escolar');
  res.json(await obtenerAnio(nuevo.id));
});

/* ---------- Cursos ---------- */

const cursoSchema = z.object({
  nombre: z.string().trim().min(3, 'Mínimo 3 caracteres').max(60),
  nivel,
  priorizado: z.boolean(),
  activo: z.boolean().optional(),
});

router.get('/cursos', async (req, res) => {
  const { rows } = await query(
    `SELECT c.id, c.nombre, c.nivel, c.priorizado, c.activo,
            (SELECT count(*)::int FROM pruebas p WHERE p.curso_id = c.id) AS pruebas
       FROM cursos c ORDER BY c.nivel, c.priorizado DESC, c.nombre`,
  );
  res.json(rows);
});

router.post('/cursos', async (req, res) => {
  const c = cursoSchema.parse(req.body);
  const { rows } = await query(
    'INSERT INTO cursos (nombre, nivel, priorizado) VALUES ($1, $2, $3) RETURNING id, nombre, nivel, priorizado, activo',
    [c.nombre, c.nivel, c.priorizado],
  );
  req.log.info({ cursoId: rows[0].id }, 'Curso creado');
  res.status(201).json(rows[0]);
});

router.put('/cursos/:id', async (req, res) => {
  const id = idParam(req);
  const c = cursoSchema.parse(req.body);
  const { rows: antes } = await query('SELECT nivel FROM cursos WHERE id = $1', [id]);
  if (!antes[0]) throw noEncontrado('Curso');
  if (antes[0].nivel !== c.nivel) throw new HttpError(409, 'El nivel de un curso no se puede cambiar; crea uno nuevo');
  const { rows } = await query(
    'UPDATE cursos SET nombre = $1, priorizado = $2, activo = $3 WHERE id = $4 RETURNING id, nombre, nivel, priorizado, activo',
    [c.nombre, c.priorizado, c.activo ?? true, id],
  );
  res.json(rows[0]);
});

router.delete('/cursos/:id', async (req, res) => {
  const id = idParam(req);
  const { rows } = await query('SELECT count(*)::int AS n FROM pruebas WHERE curso_id = $1', [id]);
  if (rows[0].n) throw new HttpError(409, 'El curso ya tiene notas registradas. Desactívalo para que no se dicte más.');
  await transaccion(async (client) => {
    await client.query('DELETE FROM asignaciones WHERE curso_id = $1', [id]);
    const { rowCount } = await client.query('DELETE FROM cursos WHERE id = $1', [id]);
    if (!rowCount) throw noEncontrado('Curso');
  });
  res.status(204).end();
});

/* ---------- Aulas y tutores ---------- */

const aulaSchema = z.object({
  anioId: idSchema,
  nivel,
  grado: z.coerce.number().int().min(1, 'Grado de 1 a 6').max(6, 'Grado de 1 a 6'),
  seccion: z.string().trim().toUpperCase().min(1, 'Escribe la sección').max(3).regex(/^[A-Z0-9Ñ]+$/, 'Solo letras o números, ej. A'),
  tutorId: idSchema.nullable().optional(),
}).refine((a) => a.nivel === 'PRIMARIA' || a.grado <= 5, { message: 'Secundaria va de 1.° a 5.°', path: ['grado'] });

async function exigirDocenteActivo(usuarioId) {
  if (!usuarioId) return;
  const { rows } = await query("SELECT 1 FROM usuarios WHERE id = $1 AND rol IN ('DOCENTE', 'DIRECTOR') AND activo", [usuarioId]);
  if (!rows[0]) throw new HttpError(400, 'El tutor debe ser un docente activo');
}

// GET /api/admin/aulas?anio=ID → aulas del año con su tutor y cuántos cursos tienen profesor
router.get('/aulas', async (req, res) => {
  const anio = await anioDeConsulta(req);
  if (!anio) return res.json({ anio: null, aulas: [] });
  const { rows } = await query(
    `SELECT a.id, a.nombre, a.nivel, a.grado, a.seccion, a.tutor_id AS "tutorId", u.nombre AS tutor,
            (SELECT count(*)::int FROM matriculas m WHERE m.aula_id = a.id) AS estudiantes,
            (SELECT count(*)::int FROM asignaciones asg WHERE asg.aula_id = a.id) AS "cursosConProfesor",
            (SELECT count(*)::int FROM cursos c WHERE c.nivel = a.nivel AND c.activo) AS "totalCursos"
       FROM aulas a LEFT JOIN usuarios u ON u.id = a.tutor_id
      WHERE a.anio_id = $1 ORDER BY a.nivel, a.grado, a.seccion`,
    [anio.id],
  );
  res.json({ anio, aulas: rows });
});

router.post('/aulas', async (req, res) => {
  const a = aulaSchema.parse(req.body);
  const anio = await obtenerAnio(a.anioId);
  exigirAnioAbierto(anio.estado);
  await exigirDocenteActivo(a.tutorId);
  const { rows } = await query(
    'INSERT INTO aulas (anio_id, nivel, grado, seccion, tutor_id) VALUES ($1, $2, $3, $4, $5) RETURNING id, nombre',
    [a.anioId, a.nivel, a.grado, a.seccion, a.tutorId ?? null],
  );
  req.log.info({ aulaId: rows[0].id }, 'Aula creada');
  res.status(201).json(rows[0]);
});

async function aulaAdmin(id) {
  const { rows } = await query(
    `SELECT a.*, an.estado AS anio_estado,
            (SELECT count(*)::int FROM matriculas m WHERE m.aula_id = a.id) AS estudiantes,
            (SELECT count(*)::int FROM pruebas p WHERE p.aula_id = a.id) AS pruebas
       FROM aulas a JOIN anios_escolares an ON an.id = a.anio_id WHERE a.id = $1`,
    [id],
  );
  if (!rows[0]) throw noEncontrado('Aula');
  return rows[0];
}

router.put('/aulas/:id', async (req, res) => {
  const aula = await aulaAdmin(idParam(req));
  exigirAnioAbierto(aula.anio_estado);
  const a = aulaSchema.parse({ ...req.body, anioId: aula.anio_id });
  if ((a.nivel !== aula.nivel || a.grado !== aula.grado) && (aula.estudiantes || aula.pruebas)) {
    throw new HttpError(409, 'El aula ya tiene estudiantes: solo se puede cambiar su sección y su tutor');
  }
  await exigirDocenteActivo(a.tutorId);
  const { rows } = await query(
    'UPDATE aulas SET nivel = $1, grado = $2, seccion = $3, tutor_id = $4 WHERE id = $5 RETURNING id, nombre',
    [a.nivel, a.grado, a.seccion, a.tutorId ?? null, aula.id],
  );
  if (a.nivel !== aula.nivel) await query('DELETE FROM asignaciones WHERE aula_id = $1', [aula.id]);
  req.log.info({ aulaId: aula.id, tutorId: a.tutorId }, 'Aula actualizada');
  res.json(rows[0]);
});

router.delete('/aulas/:id', async (req, res) => {
  const aula = await aulaAdmin(idParam(req));
  exigirAnioAbierto(aula.anio_estado);
  if (aula.estudiantes || aula.pruebas) throw new HttpError(409, 'Solo se puede eliminar un aula sin estudiantes ni notas');
  await query('DELETE FROM aulas WHERE id = $1', [aula.id]);
  res.status(204).end();
});

/* ---------- Profesores de cada curso ---------- */

// GET /api/admin/aulas/:id/asignaciones → cursos del nivel con su profesor (o null)
router.get('/aulas/:id/asignaciones', async (req, res) => {
  const aula = await aulaAdmin(idParam(req));
  const { rows } = await query(
    `SELECT c.id AS "cursoId", c.nombre AS curso, c.priorizado, asg.docente_id AS "docenteId", u.nombre AS docente
       FROM cursos c LEFT JOIN asignaciones asg ON asg.curso_id = c.id AND asg.aula_id = $1
       LEFT JOIN usuarios u ON u.id = asg.docente_id
      WHERE c.nivel = $2 AND (c.activo OR asg.id IS NOT NULL)
      ORDER BY c.priorizado DESC, c.nombre`,
    [aula.id, aula.nivel],
  );
  res.json({ aula: { id: aula.id, nombre: aula.nombre, nivel: aula.nivel, tutorId: aula.tutor_id }, cursos: rows });
});

const asignacionesSchema = z.object({
  asignaciones: z.array(z.object({ cursoId: idSchema, docenteId: idSchema.nullable() })).max(30),
});

// PUT /api/admin/aulas/:id/asignaciones → quién dicta cada curso en el aula
router.put('/aulas/:id/asignaciones', async (req, res) => {
  const aula = await aulaAdmin(idParam(req));
  exigirAnioAbierto(aula.anio_estado);
  const { asignaciones } = asignacionesSchema.parse(req.body);
  const { rows: cursos } = await query('SELECT id FROM cursos WHERE nivel = $1', [aula.nivel]);
  const delNivel = new Set(cursos.map((c) => c.id));
  for (const a of asignaciones) {
    if (!delNivel.has(a.cursoId)) throw new HttpError(400, 'Hay cursos que no son del nivel del aula');
    await exigirDocenteActivo(a.docenteId);
  }
  await transaccion(async (client) => {
    for (const a of asignaciones) {
      if (a.docenteId) {
        await client.query(
          `INSERT INTO asignaciones (docente_id, aula_id, curso_id) VALUES ($1, $2, $3)
           ON CONFLICT (aula_id, curso_id) DO UPDATE SET docente_id = EXCLUDED.docente_id`,
          [a.docenteId, aula.id, a.cursoId],
        );
      } else {
        await client.query('DELETE FROM asignaciones WHERE aula_id = $1 AND curso_id = $2', [aula.id, a.cursoId]);
      }
    }
  });
  req.log.info({ aulaId: aula.id, cambios: asignaciones.length }, 'Profesores del aula actualizados');
  res.json({ ok: true });
});

/* ---------- Personal: dirección y docentes ---------- */

const ROLES_PERSONAL = "('DIRECTOR', 'SUBDIRECTOR', 'DOCENTE')";
const personalSchema = z
  .object({
    nombre: z.string().trim().min(3, 'Mínimo 3 caracteres').max(120),
    email: z.email('Correo inválido').trim().toLowerCase(),
    rol: z.enum(['DIRECTOR', 'SUBDIRECTOR', 'DOCENTE']),
    nivel: nivel.optional().nullable(), // solo la subdirección
    activo: z.boolean().optional(),
  })
  .refine((p) => p.rol !== 'SUBDIRECTOR' || p.nivel, { message: 'Elige el nivel que verá la subdirección', path: ['nivel'] })
  .transform((p) => ({ ...p, nivel: p.rol === 'SUBDIRECTOR' ? p.nivel : null }));

// GET /api/admin/personal → dirección y docentes, con lo que tienen a cargo en el año activo
router.get('/personal', async (req, res) => {
  const anio = await anioActivo();
  const { rows } = await query(
    `SELECT u.id, u.nombre, u.email, u.rol, u.nivel, u.activo,
            (SELECT string_agg(a.nombre || ' ' || initcap(a.nivel::text), ', ' ORDER BY a.nivel, a.grado, a.seccion)
               FROM aulas a WHERE a.tutor_id = u.id AND a.anio_id = $1) AS "tutorDe",
            (SELECT count(*)::int FROM asignaciones asg JOIN aulas a ON a.id = asg.aula_id
              WHERE asg.docente_id = u.id AND a.anio_id = $1) AS cursos
       FROM usuarios u WHERE u.rol IN ${ROLES_PERSONAL}
      ORDER BY u.activo DESC, u.rol, u.nombre`,
    [anio?.id ?? 0],
  );
  res.json(rows);
});

// POST /api/admin/personal → nueva cuenta con contraseña temporal (se devuelve una sola vez)
router.post('/personal', async (req, res) => {
  const p = personalSchema.parse(req.body);
  const password = generarPassword();
  const { rows } = await query(
    `INSERT INTO usuarios (nombre, email, password_hash, rol, nivel, debe_cambiar_password)
     VALUES ($1, $2, $3, $4, $5, true) RETURNING id, nombre, email, rol, nivel, activo`,
    [p.nombre, p.email, await hashPassword(password), p.rol, p.nivel],
  );
  req.log.info({ usuarioId: rows[0].id, rol: p.rol }, 'Cuenta de personal creada');
  res.status(201).json({ ...rows[0], password });
});

router.put('/personal/:id', async (req, res) => {
  const id = idParam(req);
  const p = personalSchema.parse(req.body);
  const { rows: antes } = await query(`SELECT rol FROM usuarios WHERE id = $1 AND rol IN ${ROLES_PERSONAL}`, [id]);
  if (!antes[0]) throw noEncontrado('Usuario');
  if (id === req.usuario.id && (p.rol !== 'DIRECTOR' || p.activo === false)) {
    throw new HttpError(409, 'No puedes quitarte tu propio acceso de dirección');
  }
  const { rows } = await query(
    `UPDATE usuarios SET nombre = $1, email = $2, rol = $3, nivel = $4, activo = $5 WHERE id = $6
     RETURNING id, nombre, email, rol, nivel, activo`,
    [p.nombre, p.email, p.rol, p.nivel, p.activo ?? true, id],
  );
  req.log.info({ usuarioId: id, activo: rows[0].activo }, 'Cuenta de personal actualizada');
  res.json(rows[0]);
});

// POST /api/admin/personal/:id/restablecer → nueva contraseña temporal
router.post('/personal/:id/restablecer', async (req, res) => {
  const id = idParam(req);
  const password = generarPassword();
  const { rows } = await query(
    `UPDATE usuarios SET password_hash = $1, debe_cambiar_password = true
      WHERE id = $2 AND rol IN ${ROLES_PERSONAL} RETURNING email`,
    [await hashPassword(password), id],
  );
  if (!rows[0]) throw noEncontrado('Usuario');
  req.log.info({ usuarioId: id }, 'Contraseña de personal restablecida');
  res.json({ email: rows[0].email, password });
});

/* ---------- Tipos de evaluación ---------- */

const tipoSchema = z.object({
  nombre: z.string().trim().min(3, 'Mínimo 3 caracteres').max(40),
  peso: z.coerce.number().int('Peso entero').min(1, 'Peso de 1 a 100').max(100, 'Peso de 1 a 100'),
  activo: z.boolean().optional(),
});

router.get('/tipos-evaluacion', async (req, res) => {
  const { rows } = await query(
    `SELECT t.id, t.nombre, t.peso, t.activo,
            (SELECT count(*)::int FROM pruebas p WHERE p.tipo_id = t.id) AS evaluaciones
       FROM tipos_evaluacion t ORDER BY t.orden, t.id`,
  );
  res.json(rows);
});

router.post('/tipos-evaluacion', async (req, res) => {
  const t = tipoSchema.parse(req.body);
  const { rows } = await query(
    `INSERT INTO tipos_evaluacion (nombre, peso, orden)
     VALUES ($1, $2, (SELECT coalesce(max(orden), 0) + 1 FROM tipos_evaluacion)) RETURNING id, nombre, peso, activo`,
    [t.nombre, t.peso],
  );
  req.log.info({ tipoId: rows[0].id }, 'Tipo de evaluación creado');
  res.status(201).json(rows[0]);
});

// Cambiar el peso recalcula los promedios de todo el año (se calculan al consultar)
router.put('/tipos-evaluacion/:id', async (req, res) => {
  const t = tipoSchema.parse(req.body);
  const { rows } = await query(
    'UPDATE tipos_evaluacion SET nombre = $1, peso = $2, activo = $3 WHERE id = $4 RETURNING id, nombre, peso, activo',
    [t.nombre, t.peso, t.activo ?? true, idParam(req)],
  );
  if (!rows[0]) throw noEncontrado('Tipo de evaluación');
  req.log.info({ tipoId: rows[0].id, peso: t.peso }, 'Tipo de evaluación actualizado');
  res.json(rows[0]);
});

router.delete('/tipos-evaluacion/:id', async (req, res) => {
  const id = idParam(req);
  const { rows } = await query('SELECT count(*)::int AS n FROM pruebas WHERE tipo_id = $1', [id]);
  if (rows[0].n) throw new HttpError(409, 'Ya hay evaluaciones de este tipo. Desactívalo para que no se use más.');
  const { rowCount } = await query('DELETE FROM tipos_evaluacion WHERE id = $1', [id]);
  if (!rowCount) throw noEncontrado('Tipo de evaluación');
  res.status(204).end();
});

/* ---------- Cierre de bimestres o trimestres ---------- */

async function tramoAdmin(req) {
  const anio = await obtenerAnio(idParam(req));
  exigirAnioAbierto(anio.estado);
  const numero = idSchema.parse(req.params.numero);
  const { rows } = await query('SELECT id, numero, cerrado FROM tramos WHERE anio_id = $1 AND numero = $2', [anio.id, numero]);
  if (!rows[0]) throw noEncontrado('Bimestre o trimestre');
  return rows[0];
}

// POST /api/admin/anios/:id/tramos/:numero/cerrar → sus notas ya no se editan (solo con corrección autorizada)
router.post('/anios/:id/tramos/:numero/cerrar', async (req, res) => {
  const tramo = await tramoAdmin(req);
  await query('UPDATE tramos SET cerrado = true, cerrado_en = now(), cerrado_por = $1 WHERE id = $2', [req.usuario.id, tramo.id]);
  req.log.info({ tramoId: tramo.id }, 'Tramo cerrado');
  res.json({ ok: true, numero: tramo.numero, cerrado: true });
});

router.post('/anios/:id/tramos/:numero/reabrir', async (req, res) => {
  const tramo = await tramoAdmin(req);
  await query('UPDATE tramos SET cerrado = false, cerrado_en = NULL, cerrado_por = NULL WHERE id = $1', [tramo.id]);
  req.log.warn({ tramoId: tramo.id, usuarioId: req.usuario.id }, 'Tramo reabierto');
  res.json({ ok: true, numero: tramo.numero, cerrado: false });
});

/* ---------- Correcciones de notas de bimestres cerrados ---------- */

// GET /api/admin/correcciones?estado=PENDIENTE|APROBADA|RECHAZADA
router.get('/correcciones', async (req, res) => {
  const estado = ['PENDIENTE', 'APROBADA', 'RECHAZADA'].includes(req.query.estado) ? req.query.estado : 'PENDIENTE';
  const { rows } = await query(
    `SELECT co.id, co.estado, co.nota_anterior AS "notaAnterior", co.nota_nueva AS "notaNueva", co.motivo, co.comentario,
            co.solicitada_en AS "solicitadaEn", co.decidida_en AS "decididaEn",
            sol.nombre AS "solicitadaPor", dec.nombre AS "decididaPor",
            e.nombres || ' ' || e.apellidos AS estudiante, a.nombre AS aula, a.nivel, c.nombre AS curso,
            p.tema, p.fecha, te.nombre AS tipo
       FROM correcciones co
       JOIN pruebas p ON p.id = co.prueba_id
       JOIN aulas a ON a.id = p.aula_id
       JOIN cursos c ON c.id = p.curso_id
       JOIN tipos_evaluacion te ON te.id = p.tipo_id
       JOIN estudiantes e ON e.id = co.estudiante_id
       LEFT JOIN usuarios sol ON sol.id = co.solicitada_por
       LEFT JOIN usuarios dec ON dec.id = co.decidida_por
      WHERE co.estado = $1 AND ($2::nivel_educativo IS NULL OR a.nivel = $2)
      ORDER BY co.solicitada_en ${estado === 'PENDIENTE' ? 'ASC' : 'DESC'}
      LIMIT 200`,
    [estado, nivelDeAcceso(req.usuario)],
  );
  res.json(rows);
});

const decisionCorreccionSchema = z.object({
  estado: z.enum(['APROBADA', 'RECHAZADA']),
  comentario: z.string().trim().max(255).optional().nullable().transform((v) => v || null),
});

// PUT /api/admin/correcciones/:id → aprobar (se aplica la nota) o rechazar
router.put('/correcciones/:id', async (req, res) => {
  const id = idParam(req);
  const d = decisionCorreccionSchema.parse(req.body);
  const resultado = await transaccion(async (client) => {
    const { rows } = await client.query(
      `SELECT co.*, p.aula_id, p.curso_id, p.fecha, p.tema, a.nivel
         FROM correcciones co JOIN pruebas p ON p.id = co.prueba_id JOIN aulas a ON a.id = p.aula_id
        WHERE co.id = $1 AND co.estado = 'PENDIENTE' FOR UPDATE OF co`,
      [id],
    );
    const co = rows[0];
    if (!co) throw new HttpError(409, 'La corrección no existe o ya fue decidida');
    if (!veNivel(req.usuario, co.nivel)) throw new HttpError(403, 'Esa corrección es de otro nivel');
    if (d.estado === 'APROBADA') {
      const antes = await notasActuales(client, co.prueba_id, [co.estudiante_id]);
      const prueba = { id: co.prueba_id, aula_id: co.aula_id, curso_id: co.curso_id, fecha: co.fecha, tema: co.tema };
      await auditarNotas(client, prueba, antes, [{ estudianteId: co.estudiante_id, nota: co.nota_nueva }], {
        usuarioId: req.usuario.id,
        origen: 'CORRECCION',
        correccionId: co.id,
      });
      if (co.nota_nueva == null) {
        await client.query('DELETE FROM notas_prueba WHERE prueba_id = $1 AND estudiante_id = $2', [co.prueba_id, co.estudiante_id]);
      } else {
        await client.query(
          `INSERT INTO notas_prueba (prueba_id, estudiante_id, nota) VALUES ($1, $2, $3)
           ON CONFLICT (prueba_id, estudiante_id) DO UPDATE SET nota = EXCLUDED.nota`,
          [co.prueba_id, co.estudiante_id, co.nota_nueva],
        );
      }
    }
    await client.query('UPDATE correcciones SET estado = $1, comentario = $2, decidida_por = $3, decidida_en = now() WHERE id = $4', [
      d.estado, d.comentario, req.usuario.id, id,
    ]);
    return co;
  });
  req.log.info({ correccionId: id, estado: d.estado, pruebaId: resultado.prueba_id }, 'Corrección de nota decidida');
  res.json({ ok: true, estado: d.estado });
});

/* ---------- Familias: apoderados y sus hijos ---------- */

const dniApoderado = z.string().trim().toUpperCase().regex(/^[0-9A-Z]{8,12}$/, 'DNI de 8 dígitos (o carné de extranjería)');
const vinculoSchema = z.object({
  estudianteId: idSchema,
  parentesco: z.string().trim().min(3, 'Escribe el parentesco').max(30),
});
const apoderadoSchema = z.object({
  nombre: z.string().trim().min(3, 'Mínimo 3 caracteres').max(120),
  dni: dniApoderado,
  email: z.email('Correo inválido').trim().toLowerCase().optional().nullable().or(z.literal('').transform(() => null)),
  telefono: z.string().trim().max(20).optional().nullable().transform((v) => v || null),
  activo: z.boolean().optional(),
});

async function listaApoderados(where, params) {
  const { rows } = await query(
    `SELECT u.id, u.nombre, u.dni, u.email, u.telefono, u.activo,
            coalesce(json_agg(json_build_object('estudianteId', e.id, 'nombre', e.nombres || ' ' || e.apellidos,
                                                'codigo', e.codigo, 'parentesco', v.parentesco, 'aula', ult.aula))
                     FILTER (WHERE e.id IS NOT NULL), '[]') AS hijos
       FROM usuarios u
       LEFT JOIN vinculos_familia v ON v.apoderado_id = u.id
       LEFT JOIN estudiantes e ON e.id = v.estudiante_id
       LEFT JOIN LATERAL (
         SELECT a.nombre || ' ' || lower(a.nivel::text) AS aula FROM matriculas m
           JOIN aulas a ON a.id = m.aula_id JOIN anios_escolares an ON an.id = m.anio_id
          WHERE m.estudiante_id = e.id ORDER BY an.anio DESC LIMIT 1
       ) ult ON true
      WHERE u.rol = 'APODERADO' AND (${where})
      GROUP BY u.id ORDER BY u.nombre LIMIT 50`,
    params,
  );
  return rows;
}

// GET /api/admin/apoderados?q= → busca por nombre o DNI del apoderado, o por nombre o código de un hijo
router.get('/apoderados', async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  if (q.length < 2) {
    const { rows } = await query(
      `SELECT count(*)::int AS apoderados,
              (SELECT count(*)::int FROM matriculas m JOIN anios_escolares an ON an.id = m.anio_id AND an.estado = 'ACTIVO'
                WHERE NOT EXISTS (SELECT 1 FROM vinculos_familia v WHERE v.estudiante_id = m.estudiante_id)) AS "estudiantesSinApoderado"
         FROM usuarios WHERE rol = 'APODERADO'`,
    );
    return res.json({ resumen: rows[0], apoderados: [] });
  }
  const patron = `%${q.toLowerCase()}%`;
  const apoderados = await listaApoderados(
    `lower(u.nombre) LIKE $1 OR upper(coalesce(u.dni, '')) = upper($2) OR EXISTS (
       SELECT 1 FROM vinculos_familia v2 JOIN estudiantes e2 ON e2.id = v2.estudiante_id
        WHERE v2.apoderado_id = u.id AND (lower(e2.nombres || ' ' || e2.apellidos) LIKE $1 OR upper(e2.codigo) = upper($2)))`,
    [patron, q],
  );
  res.json({ resumen: null, apoderados });
});

// GET /api/admin/estudiantes?q= → estudiantes del año activo para vincularlos
router.get('/estudiantes', async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  if (q.length < 2) return res.json([]);
  const { rows } = await query(
    `SELECT e.id, e.nombres, e.apellidos, e.codigo, e.dni, a.nombre AS aula, a.nivel
       FROM estudiantes e
       JOIN matriculas m ON m.estudiante_id = e.id
       JOIN anios_escolares an ON an.id = m.anio_id AND an.estado = 'ACTIVO'
       JOIN aulas a ON a.id = m.aula_id
      WHERE lower(e.nombres || ' ' || e.apellidos) LIKE $1 OR upper(e.codigo) = upper($2) OR e.dni = $2
      ORDER BY e.apellidos, e.nombres LIMIT 20`,
    [`%${q.toLowerCase()}%`, q],
  );
  res.json(rows);
});

// POST /api/admin/apoderados → cuenta del apoderado (entra con su DNI) y sus hijos. La contraseña temporal se ve una vez.
router.post('/apoderados', async (req, res) => {
  const d = apoderadoSchema.extend({ hijos: z.array(vinculoSchema).min(1, 'Vincula al menos un hijo').max(10) }).parse(req.body);
  const password = generarPassword();
  const creado = await transaccion(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO usuarios (nombre, email, dni, telefono, password_hash, rol, debe_cambiar_password)
       VALUES ($1, $2, $3, $4, $5, 'APODERADO', true) RETURNING id, nombre, dni, email`,
      [d.nombre, d.email ?? null, d.dni, d.telefono ?? null, await hashPassword(password)],
    );
    for (const h of d.hijos) {
      await client.query('INSERT INTO vinculos_familia (apoderado_id, estudiante_id, parentesco) VALUES ($1, $2, $3)', [
        rows[0].id, h.estudianteId, h.parentesco,
      ]);
    }
    return rows[0];
  });
  req.log.info({ apoderadoId: creado.id, hijos: d.hijos.length }, 'Apoderado creado');
  res.status(201).json({ ...creado, password });
});

async function apoderadoAdmin(id) {
  const { rows } = await query("SELECT id, nombre FROM usuarios WHERE id = $1 AND rol = 'APODERADO'", [id]);
  if (!rows[0]) throw noEncontrado('Apoderado');
  return rows[0];
}

router.put('/apoderados/:id', async (req, res) => {
  const ap = await apoderadoAdmin(idParam(req));
  const d = apoderadoSchema.parse(req.body);
  const { rows } = await query(
    `UPDATE usuarios SET nombre = $1, dni = $2, email = $3, telefono = $4, activo = $5 WHERE id = $6
     RETURNING id, nombre, dni, email, telefono, activo`,
    [d.nombre, d.dni, d.email ?? null, d.telefono ?? null, d.activo ?? true, ap.id],
  );
  res.json(rows[0]);
});

router.post('/apoderados/:id/vinculos', async (req, res) => {
  const ap = await apoderadoAdmin(idParam(req));
  const d = vinculoSchema.parse(req.body);
  await query(
    `INSERT INTO vinculos_familia (apoderado_id, estudiante_id, parentesco) VALUES ($1, $2, $3)
     ON CONFLICT (apoderado_id, estudiante_id) DO UPDATE SET parentesco = EXCLUDED.parentesco`,
    [ap.id, d.estudianteId, d.parentesco],
  );
  res.status(201).json({ ok: true });
});

router.delete('/apoderados/:id/vinculos/:estudianteId', async (req, res) => {
  const ap = await apoderadoAdmin(idParam(req));
  await query('DELETE FROM vinculos_familia WHERE apoderado_id = $1 AND estudiante_id = $2', [ap.id, idParam(req, 'estudianteId')]);
  res.status(204).end();
});

router.post('/apoderados/:id/restablecer', async (req, res) => {
  const ap = await apoderadoAdmin(idParam(req));
  const password = generarPassword();
  const { rows } = await query('UPDATE usuarios SET password_hash = $1, debe_cambiar_password = true WHERE id = $2 RETURNING dni, email', [
    await hashPassword(password), ap.id,
  ]);
  res.json({ nombre: ap.nombre, dni: rows[0].dni, email: rows[0].email, password });
});

const importarApoderadosSchema = z.object({
  filas: z
    .array(
      z.object({
        codigoEstudiante: z.string().trim().min(1, 'Falta el código del estudiante').max(20),
        dni: dniApoderado,
        nombre: z.string().trim().min(3, 'Falta el nombre del apoderado').max(120),
        parentesco: z.string().trim().max(30).optional().transform((v) => v || 'Apoderado'),
        email: z.string().trim().toLowerCase().max(160).optional().transform((v) => v || null),
        telefono: z.string().trim().max(20).optional().transform((v) => v || null),
      }),
    )
    .min(1, 'El archivo no tiene filas')
    .max(1500),
});

// POST /api/admin/apoderados/importar → desde Excel: crea a los apoderados que no existen (por DNI) y los vincula. Todo o nada.
router.post('/apoderados/importar', async (req, res) => {
  const { filas } = importarApoderadosSchema.parse(req.body);
  const codigos = [...new Set(filas.map((f) => f.codigoEstudiante.toUpperCase()))];
  const dnis = [...new Set(filas.map((f) => f.dni))];
  const [{ rows: estudiantes }, { rows: existentes }] = await Promise.all([
    query('SELECT id, upper(codigo) AS codigo FROM estudiantes WHERE upper(codigo) = ANY($1::text[])', [codigos]),
    query("SELECT id, upper(dni) AS dni, rol FROM usuarios WHERE upper(dni) = ANY($1::text[])", [dnis]),
  ]);
  const estudianteDe = new Map(estudiantes.map((e) => [e.codigo, e.id]));
  const usuarioDe = new Map(existentes.map((u) => [u.dni, u]));
  const problemas = [];
  filas.forEach((f, i) => {
    if (!estudianteDe.has(f.codigoEstudiante.toUpperCase())) problemas.push({ fila: i + 1, mensaje: `No existe un estudiante con el código ${f.codigoEstudiante}` });
    const u = usuarioDe.get(f.dni);
    if (u && u.rol !== 'APODERADO') problemas.push({ fila: i + 1, mensaje: `El DNI ${f.dni} ya es de una cuenta que no es de apoderado` });
    if (f.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) problemas.push({ fila: i + 1, mensaje: 'Correo inválido' });
  });
  if (problemas.length) throw new HttpError(400, 'Hay filas con problemas: corrígelas y vuelve a importar', problemas);

  const resultado = await transaccion(async (client) => {
    const nuevos = [];
    const idPorDni = new Map([...usuarioDe].map(([dni, u]) => [dni, u.id]));
    let vinculados = 0;
    for (const f of filas) {
      let id = idPorDni.get(f.dni);
      if (!id) {
        const password = generarPassword();
        const { rows } = await client.query(
          `INSERT INTO usuarios (nombre, email, dni, telefono, password_hash, rol, debe_cambiar_password)
           VALUES ($1, $2, $3, $4, $5, 'APODERADO', true) RETURNING id`,
          [f.nombre, f.email, f.dni, f.telefono, await hashPassword(password)],
        );
        id = rows[0].id;
        idPorDni.set(f.dni, id);
        nuevos.push({ nombre: f.nombre, dni: f.dni, email: f.email, password });
      }
      const { rowCount } = await client.query(
        `INSERT INTO vinculos_familia (apoderado_id, estudiante_id, parentesco) VALUES ($1, $2, $3)
         ON CONFLICT (apoderado_id, estudiante_id) DO NOTHING`,
        [id, estudianteDe.get(f.codigoEstudiante.toUpperCase()), f.parentesco],
      );
      vinculados += rowCount;
    }
    return { nuevos, vinculados };
  });
  req.log.info({ nuevos: resultado.nuevos.length, vinculados: resultado.vinculados }, 'Apoderados importados');
  res.status(201).json(resultado);
});

export default router;
