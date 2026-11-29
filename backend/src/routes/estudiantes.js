import { Router } from 'express';
import { query, transaccion } from '../db.js';
import { HttpError, noEncontrado } from '../errors.js';
import { obtenerAulaPermitida } from '../middleware/auth.js';
import { estudianteSchema, idParam, importarEstudiantesSchema } from '../validacion.js';
import { exigirAnioAbierto } from '../services/anio.js';
import { crearEstudianteConCuenta, dominioDelColegio, generarPassword, hashPassword } from '../services/cuentas.js';

// Estudiantes de un aula (tutor y dirección). Cada estudiante tiene su cuenta para el portal.
const router = Router();

/** El estudiante con su aula del año activo (o la última que tuvo). */
async function estudiantePermitido(id, usuario) {
  const { rows } = await query(
    `SELECT e.id, e.nombres, e.apellidos, e.codigo, e.dni, e.usuario_id, m.aula_id AS "aulaId"
       FROM estudiantes e
       JOIN matriculas m ON m.estudiante_id = e.id
       JOIN anios_escolares an ON an.id = m.anio_id
      WHERE e.id = $1 ORDER BY an.anio DESC LIMIT 1`,
    [id],
  );
  if (!rows[0]) throw noEncontrado('Estudiante');
  const aula = await obtenerAulaPermitida(rows[0].aulaId, usuario);
  return { estudiante: rows[0], aula };
}

const sinInterno = ({ usuario_id, ...e }) => e;

// GET /api/estudiantes/:id
router.get('/:id', async (req, res) => {
  const { estudiante } = await estudiantePermitido(idParam(req), req.usuario);
  res.json(sinInterno(estudiante));
});

// POST /api/estudiantes → crea al estudiante con su cuenta. La contraseña temporal se devuelve una sola vez.
router.post('/', async (req, res) => {
  const datos = estudianteSchema.parse(req.body);
  const aula = await obtenerAulaPermitida(datos.aulaId, req.usuario);
  exigirAnioAbierto(aula.anio_estado);
  const creado = await transaccion(async (client) => crearEstudianteConCuenta(client, datos, aula, await dominioDelColegio(client)));
  req.log.info({ estudianteId: creado.id }, 'Estudiante creado');
  res.status(201).json(creado);
});

// POST /api/estudiantes/importar → varios estudiantes a la vez (desde Excel). Todo o nada.
router.post('/importar', async (req, res) => {
  const { aulaId, estudiantes } = importarEstudiantesSchema.parse(req.body);
  const aula = await obtenerAulaPermitida(aulaId, req.usuario);
  exigirAnioAbierto(aula.anio_estado);

  // Revisa todo antes de guardar, para devolver la lista completa de problemas por fila
  const problemas = [];
  const vistos = { codigo: new Map(), dni: new Map() };
  estudiantes.forEach((e, i) => {
    for (const campo of ['codigo', 'dni']) {
      const valor = e[campo]?.toUpperCase();
      if (!valor) continue;
      if (vistos[campo].has(valor)) problemas.push({ fila: i + 1, mensaje: `${campo === 'dni' ? 'DNI' : 'Código'} repetido en el archivo (fila ${vistos[campo].get(valor)})` });
      else vistos[campo].set(valor, i + 1);
    }
  });
  const { rows: existentes } = await query(
    'SELECT codigo, dni FROM estudiantes WHERE upper(codigo) = ANY($1::text[]) OR upper(dni) = ANY($2::text[])',
    [[...vistos.codigo.keys()], [...vistos.dni.keys()]],
  );
  for (const ex of existentes) {
    const filaCodigo = vistos.codigo.get(ex.codigo.toUpperCase());
    if (filaCodigo) problemas.push({ fila: filaCodigo, mensaje: `Ya existe un estudiante con el código ${ex.codigo}` });
    const filaDni = ex.dni && vistos.dni.get(ex.dni.toUpperCase());
    if (filaDni) problemas.push({ fila: filaDni, mensaje: `Ya existe un estudiante con el DNI ${ex.dni}` });
  }
  if (problemas.length) {
    throw new HttpError(400, 'Hay filas con problemas: corrígelas y vuelve a importar', problemas.sort((a, b) => a.fila - b.fila));
  }

  const creados = await transaccion(async (client) => {
    const dominio = await dominioDelColegio(client);
    const lista = [];
    for (const e of estudiantes) lista.push(await crearEstudianteConCuenta(client, e, aula, dominio));
    return lista;
  });
  req.log.info({ aulaId: aula.id, cantidad: creados.length }, 'Estudiantes importados');
  res.status(201).json({ creados: creados.length, estudiantes: creados });
});

// PUT /api/estudiantes/:id → datos y aula (dentro del mismo año escolar)
router.put('/:id', async (req, res) => {
  const id = idParam(req);
  const { estudiante, aula } = await estudiantePermitido(id, req.usuario);
  exigirAnioAbierto(aula.anio_estado);
  const datos = estudianteSchema.parse(req.body);
  const nueva = await obtenerAulaPermitida(datos.aulaId, req.usuario); // si lo cambia de aula, también debe ser suya
  if (nueva.anio_id !== aula.anio_id) throw new HttpError(400, 'Solo se puede cambiar a un aula del mismo año escolar');
  await transaccion(async (client) => {
    await client.query('UPDATE estudiantes SET nombres = $1, apellidos = $2, codigo = $3, dni = $4 WHERE id = $5', [
      datos.nombres, datos.apellidos, datos.codigo, datos.dni || null, id,
    ]);
    await client.query('UPDATE matriculas SET aula_id = $1 WHERE estudiante_id = $2 AND anio_id = $3', [nueva.id, id, aula.anio_id]);
    if (estudiante.usuario_id) {
      await client.query('UPDATE usuarios SET nombre = $1 WHERE id = $2', [`${datos.nombres} ${datos.apellidos}`, estudiante.usuario_id]);
    }
  });
  const { estudiante: actualizado } = await estudiantePermitido(id, req.usuario);
  res.json(sinInterno(actualizado));
});

// POST /api/estudiantes/:id/restablecer-acceso → nueva contraseña temporal para su cuenta
router.post('/:id/restablecer-acceso', async (req, res) => {
  const { estudiante } = await estudiantePermitido(idParam(req), req.usuario);
  if (!estudiante.usuario_id) throw new HttpError(409, 'El estudiante no tiene cuenta');
  const password = generarPassword();
  const { rows } = await query(
    'UPDATE usuarios SET password_hash = $1, debe_cambiar_password = true WHERE id = $2 RETURNING email',
    [await hashPassword(password), estudiante.usuario_id],
  );
  req.log.info({ estudianteId: estudiante.id }, 'Acceso del estudiante restablecido');
  res.json({ email: rows[0].email, password });
});

// DELETE /api/estudiantes/:id (borra también sus notas, registros, beneficios y su cuenta)
router.delete('/:id', async (req, res) => {
  const id = idParam(req);
  const { aula } = await estudiantePermitido(id, req.usuario);
  exigirAnioAbierto(aula.anio_estado);
  const { rows } = await query('DELETE FROM estudiantes WHERE id = $1 RETURNING usuario_id', [id]);
  if (rows[0]?.usuario_id) await query('DELETE FROM usuarios WHERE id = $1', [rows[0].usuario_id]);
  req.log.info({ estudianteId: id }, 'Estudiante eliminado');
  res.status(204).end();
});

export default router;
