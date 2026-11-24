import pg from 'pg';
import { config } from './config.js';

// Las columnas DATE se devuelven como texto "AAAA-MM-DD" (sin hora ni zona horaria).
pg.types.setTypeParser(1082, (valor) => valor);

// Pool de conexiones a PostgreSQL.
// Con Neon, la URL incluye ?sslmode=require y pg activa SSL solo.
export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: 5,
});

export const query = (text, params) => pool.query(text, params);

/** Ejecuta varias consultas dentro de una transacción (todo o nada). */
export async function transaccion(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const resultado = await fn(client);
    await client.query('COMMIT');
    return resultado;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
