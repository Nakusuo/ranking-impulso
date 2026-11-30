// Lee la configuración desde variables de entorno (archivo .env en local, panel de Render en la nube).

function requerida(nombre) {
  const valor = process.env[nombre];
  if (!valor) {
    console.error(`Falta la variable de entorno ${nombre}. Revisa el archivo .env (ver .env.example).`);
    process.exit(1);
  }
  return valor;
}

export const config = {
  port: Number(process.env.PORT) || 4000,
  databaseUrl: requerida('DATABASE_URL'),
  jwtSecret: requerida('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  // Orígenes del front permitidos, separados por coma.
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5174')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  isProduction: process.env.NODE_ENV === 'production',
  // Clave que Vercel envía al cron del cierre mensual (Authorization: Bearer <CRON_SECRET>). Sin ella, el cron no corre.
  cronSecret: process.env.CRON_SECRET || null,
};
