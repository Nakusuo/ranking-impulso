import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config.js';
import { query } from './db.js';
import { httpLogger } from './logger.js';
import { manejadorErrores } from './errors.js';
import { requiereAuth, requiereRol } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import aulasRoutes from './routes/aulas.js';
import estudiantesRoutes from './routes/estudiantes.js';
import registrosRoutes from './routes/registros.js';
import pruebasRoutes from './routes/pruebas.js';
import beneficiosRoutes from './routes/beneficios.js';
import estudianteRoutes from './routes/estudiante.js';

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

// Todo lo que sigue exige token JWT
app.use('/api', requiereAuth);

// Permisos por rol, según el prefijo de la ruta
const gestion = requiereRol('TUTOR', 'DIRECTOR');
const profesores = requiereRol('DOCENTE', 'TUTOR', 'DIRECTOR');
app.use(['/api/aulas', '/api/estudiantes', '/api/registros', '/api/beneficios', '/api/metas'], gestion);
app.use(['/api/mis-cursos', '/api/pruebas'], profesores);
app.use('/api/mi-avance', requiereRol('ESTUDIANTE'));

app.use('/api/aulas', aulasRoutes); // tutor y dirección
app.use('/api/estudiantes', estudiantesRoutes);
app.use('/api/registros', registrosRoutes);
app.use('/api', beneficiosRoutes); // /aulas/:id/beneficios, /beneficios/decision, /metas
app.use('/api', pruebasRoutes); // /mis-cursos, /pruebas
app.use('/api', estudianteRoutes); // /mi-avance

// GET /api/cursos?nivel=PRIMARIA|SECUNDARIA
app.get('/api/cursos', async (req, res) => {
  const nivel = ['PRIMARIA', 'SECUNDARIA'].includes(req.query.nivel) ? req.query.nivel : null;
  const { rows } = await query(
    `SELECT id, nombre, priorizado, nivel FROM cursos
      WHERE $1::nivel_educativo IS NULL OR nivel IS NULL OR nivel = $1
      ORDER BY priorizado DESC, id`,
    [nivel],
  );
  res.json(rows);
});

app.get('/api/periodos', async (req, res) => {
  const { rows } = await query('SELECT id, anio, mes FROM periodos ORDER BY anio DESC, mes DESC');
  res.json(rows);
});

app.use((req, res) => res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.path}` }));
app.use(manejadorErrores);
