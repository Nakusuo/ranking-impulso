import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config.js';
import { query } from './db.js';
import { httpLogger } from './logger.js';
import { manejadorErrores } from './errors.js';
import { exigirClaveDefinitiva, requiereAuth, requiereRol } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import aulasRoutes from './routes/aulas.js';
import estudiantesRoutes from './routes/estudiantes.js';
import registrosRoutes from './routes/registros.js';
import pruebasRoutes from './routes/pruebas.js';
import beneficiosRoutes from './routes/beneficios.js';
import estudianteRoutes from './routes/estudiante.js';
import adminRoutes from './routes/admin.js';
import asistenciaRoutes from './routes/asistencia.js';
import familiaRoutes from './routes/familia.js';
import direccionRoutes from './routes/direccion.js';
import docenteRoutes from './routes/docente.js';
import tutoriaRoutes from './routes/tutoria.js';
import solicitudesRoutes from './routes/solicitudes.js';
import pendientesRoutes from './routes/pendientes.js';
import { cerrarMesesPendientes } from './services/cierre.js';
import { HttpError } from './errors.js';
import { anioDeConsulta, periodosDelAnio } from './services/anio.js';
import { idSchema } from './validacion.js';

export const app = express();

app.set('trust proxy', 1); // Vercel está detrás de un proxy
app.use(helmet());
app.use(cors({ origin: config.corsOrigins, exposedHeaders: ['x-request-id'] }));
app.use(express.json({ limit: '100kb' }));
app.use(httpLogger);

const inicio = Date.now();

// Salud de la API (público): lo vigila UptimeRobot
app.get('/api/health', async (req, res) => {
  let baseDatos = 'ok';
  try {
    await query('SELECT 1');
  } catch {
    baseDatos = 'caida';
  }
  res.status(baseDatos === 'ok' ? 200 : 503).json({
    estado: baseDatos === 'ok' ? 'ok' : 'degradado',
    baseDatos,
    activoDesde: new Date(inicio).toISOString(),
    segundosActivo: Math.round((Date.now() - inicio) / 1000),
  });
});

app.get('/', (req, res) => res.json({ api: 'Ranking Impulso', docs: '/api/health' }));

app.use('/api/auth', authRoutes);

// Nombre del colegio (público): se muestra en el login
app.get('/api/colegio', async (req, res) => {
  const { rows } = await query('SELECT nombre FROM colegio WHERE id = 1');
  res.json({ nombre: rows[0]?.nombre ?? 'Ranking Impulso' });
});

// Cierre mensual automático (HU-31): lo llama el cron de Vercel una vez al día con "Authorization: Bearer <CRON_SECRET>".
// Cierra los meses que ya terminaron; repetirlo no cambia nada.
app.get('/api/cron/cierre-mensual', async (req, res) => {
  // Sin clave (por ejemplo, una demo con datos de prueba) el cron no hace nada, sin marcar error en los logs
  if (!config.cronSecret) {
    req.log.warn('Cierre mensual omitido: falta configurar CRON_SECRET');
    return res.json({ omitido: true, motivo: 'Falta configurar CRON_SECRET' });
  }
  if (req.headers.authorization !== `Bearer ${config.cronSecret}`) throw new HttpError(401, 'Clave del cron inválida');
  const r = await cerrarMesesPendientes({ automatico: true });
  req.log.info(r, 'Cierre mensual automático');
  res.json(r);
});

// Todo lo que sigue exige token JWT, y que la persona ya haya cambiado su contraseña temporal
app.use('/api', requiereAuth, exigirClaveDefinitiva);

// Permisos por rol, según el prefijo de la ruta.
// El tutor es un docente: cada ruta revisa además que el aula sea suya (obtenerAulaPermitida).
const personal = requiereRol('DOCENTE', 'DIRECTOR', 'SUBDIRECTOR');
app.use(['/api/aulas', '/api/estudiantes', '/api/registros', '/api/beneficios', '/api/metas'], personal);
app.use(['/api/mis-cursos', '/api/pruebas', '/api/registro-notas', '/api/tipos-evaluacion', '/api/correcciones', '/api/asistencia'], personal);
app.use(['/api/reforzamiento', '/api/observaciones', '/api/mentorias', '/api/sesiones-mentoria', '/api/solicitudes-clave'], personal);
app.use('/api/direccion', requiereRol('DIRECTOR', 'SUBDIRECTOR'));
app.use(['/api/mi-avance', '/api/mi-libreta'], requiereRol('ESTUDIANTE'));
app.use('/api/familia', requiereRol('APODERADO'));
// Las correcciones de notas también las decide la subdirección (solo las de su nivel)
const soloDirector = requiereRol('DIRECTOR');
app.use('/api/admin', (req, res, next) =>
  req.path.startsWith('/correcciones') && req.usuario.rol === 'SUBDIRECTOR' ? next() : soloDirector(req, res, next),
);

app.use('/api/admin', adminRoutes); // datos del colegio, año escolar, cursos, aulas y personal
app.use('/api/aulas', aulasRoutes); // tutor y dirección
app.use('/api/estudiantes', estudiantesRoutes);
app.use('/api/registros', registrosRoutes);
app.use('/api', beneficiosRoutes); // /aulas/:id/beneficios, /beneficios/decision, /metas
app.use('/api', pruebasRoutes); // /mis-cursos, /pruebas, /registro-notas, /correcciones
app.use('/api', asistenciaRoutes); // /asistencia
app.use('/api', estudianteRoutes); // /mi-avance, /mi-libreta
app.use('/api', familiaRoutes); // /familia (apoderados)
app.use('/api/direccion', direccionRoutes); // panel del colegio, notas atrasadas y auditoría
app.use('/api', docenteRoutes); // /mis-cursos/:aula/:curso/..., /reforzamiento, /observaciones
app.use('/api', tutoriaRoutes); // /aulas/:id/alertas, /aulas/:id/mentorias, /mentorias/:id/sesiones
app.use('/api/solicitudes-clave', solicitudesRoutes); // pedidos de contraseña nueva
app.use('/api/pendientes', pendientesRoutes); // pendientes de cada rol para el inicio

// GET /api/cursos?nivel=PRIMARIA|SECUNDARIA
app.get('/api/cursos', async (req, res) => {
  const nivel = ['PRIMARIA', 'SECUNDARIA'].includes(req.query.nivel) ? req.query.nivel : null;
  const { rows } = await query(
    `SELECT id, nombre, priorizado, nivel FROM cursos
      WHERE activo AND ($1::nivel_educativo IS NULL OR nivel = $1)
      ORDER BY priorizado DESC, id`,
    [nivel],
  );
  res.json(rows);
});

// GET /api/periodos?anio=ID | ?aula=ID → meses del año escolar que ya empezaron (sin filtro, los del año activo)
app.get('/api/periodos', async (req, res) => {
  if (req.query.aula) {
    const { rows } = await query('SELECT anio_id FROM aulas WHERE id = $1', [idSchema.parse(req.query.aula)]);
    return res.json(rows[0] ? await periodosDelAnio(rows[0].anio_id) : []);
  }
  const anio = await anioDeConsulta(req);
  res.json(anio ? await periodosDelAnio(anio.id) : []);
});

app.use((req, res) => res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.path}` }));
app.use(manejadorErrores);
