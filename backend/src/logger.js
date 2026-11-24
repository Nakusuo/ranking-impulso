import pino from 'pino';
import { pinoHttp } from 'pino-http';
import { randomUUID } from 'node:crypto';
import { config } from './config.js';

// En producción los logs salen en JSON (Render los muestra en su panel "Logs").
// En local se ven en colores y legibles.
export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  ...(config.isProduction ? {} : { transport: { target: 'pino-pretty', options: { colorize: true, singleLine: true, ignore: 'pid,hostname,req,res,responseTime' } } }),
});

// Una línea de log por cada petición: método, ruta, estado, tiempo y usuario.
export const httpLogger = pinoHttp({
  logger,
  genReqId: (req, res) => {
    const id = req.headers['x-request-id'] || randomUUID();
    res.setHeader('x-request-id', id);
    return id;
  },
  customLogLevel: (req, res, err) => {
    if (err || res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
  customSuccessMessage: (req, res, tiempo) =>
    `${req.method} ${req.originalUrl} → ${res.statusCode} (${Math.round(tiempo)} ms)`,
  customErrorMessage: (req, res) => `${req.method} ${req.originalUrl} → ${res.statusCode}`,
  customProps: (req) => (req.usuario ? { usuarioId: req.usuario.id, rol: req.usuario.rol } : {}),
  serializers: {
    req: (req) => ({ id: req.id, method: req.method, url: req.url }),
    res: (res) => ({ statusCode: res.statusCode }),
  },
  autoLogging: { ignore: (req) => req.url === '/api/health' && req.method === 'HEAD' },
});
