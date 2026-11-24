import { app } from './app.js';
import { config } from './config.js';
import { pool } from './db.js';
import { logger } from './logger.js';

const server = app.listen(config.port, () => {
  logger.info(`API de Ranking Impulso escuchando en el puerto ${config.port}`);
});

// Cierre ordenado (Render envía SIGTERM al redesplegar)
for (const senal of ['SIGTERM', 'SIGINT']) {
  process.on(senal, () => {
    logger.info(`${senal} recibido, cerrando…`);
    server.close(() => pool.end().then(() => process.exit(0)));
  });
}
