# Despliegue y monitoreo

| Parte | Servicio | Proyecto | URL |
|---|---|---|---|
| Front-end | Vercel | `ranking-impulso-web` (carpeta `frontend/`) | https://ranking-impulso-web.vercel.app |
| API | Vercel (función serverless) | `ranking-impulso-api` (carpeta `backend/`) | https://ranking-impulso-api.vercel.app |
| Base de datos | Neon (PostgreSQL, región us-east-1) | creada desde la integración de Vercel | — |

## Variables de entorno

### API (`ranking-impulso-api`)

| Variable | Valor | Origen |
|---|---|---|
| `DATABASE_URL` | Conexión a Neon (con pooling) | La integración de Neon la crea sola |
| `JWT_SECRET` | 64 caracteres aleatorios | Generada con `openssl rand -hex 32`, marcada como sensible |
| `JWT_EXPIRES_IN` | `8h` | Manual |
| `NODE_ENV` | `production` | Manual (activa los logs en JSON) |
| `CORS_ORIGIN` | `https://ranking-impulso-web.vercel.app` | Manual |
| `FECHA_DEMO` | `2026-11-29` | Solo para presentar con los datos de prueba: el sistema se comporta como si hoy fuera ese día (ver abajo). En un colegio real no se pone |
| `CRON_SECRET` | 32 caracteres aleatorios | Generada con `openssl rand -hex 16`, marcada como sensible. Vercel la envía al cron del cierre mensual |

### Front (`ranking-impulso-web`)

| Variable | Valor |
|---|---|
| `VITE_API_URL` | `https://ranking-impulso-api.vercel.app` |
| `VITE_MOSTRAR_CUENTAS_DEMO` | `true` (muestra las cuentas de prueba en el login) |

Las variables `VITE_*` se leen al **compilar**: si cambian, hay que volver a desplegar el front.

## Cómo desplegar desde cero

Requisitos: cuenta de Vercel (`npx vercel login`).

```bash
# 1. API
cd backend
npx vercel link --project ranking-impulso-api
openssl rand -hex 32 | npx vercel env add JWT_SECRET production --sensitive
printf 'production' | npx vercel env add NODE_ENV production
printf '8h' | npx vercel env add JWT_EXPIRES_IN production
openssl rand -hex 16 | npx vercel env add CRON_SECRET production --sensitive

# 2. Base de datos: crea Neon y la conecta a la API (acepta los términos de Neon)
npx vercel integration add neon

# 3. Tablas y datos de prueba en Neon (usar la URL directa, sin pooling)
npx vercel env pull /tmp/neon.env --environment=production
DATABASE_URL="$(grep ^DATABASE_URL_UNPOOLED= /tmp/neon.env | cut -d= -f2- | tr -d '"')" node db/setup.js
rm /tmp/neon.env

# 4. Front
cd ../frontend
npx vercel link --project ranking-impulso-web
printf 'https://ranking-impulso-api.vercel.app' | npx vercel env add VITE_API_URL production
printf 'true' | npx vercel env add VITE_MOSTRAR_CUENTAS_DEMO production
npx vercel deploy --prod

# 5. CORS: la API acepta solo al front, y se vuelve a desplegar
cd ../backend
printf 'https://ranking-impulso-web.vercel.app' | npx vercel env add CORS_ORIGIN production
npx vercel deploy --prod
```

### Cómo funciona la API en Vercel

- [`backend/api/index.js`](../backend/api/index.js) exporta la app de Express; Vercel la convierte en una función.
- [`backend/vercel.json`](../backend/vercel.json) redirige todas las rutas a esa función, y Express decide qué ruta atiende.
- En local se sigue usando `src/index.js`, que arranca un servidor normal con `app.listen`.
- **Cierre mensual automático:** `vercel.json` programa un cron diario a las 00:15 de Lima (`15 5 * * *` en UTC) que llama a `GET /api/cron/cierre-mensual` con `Authorization: Bearer <CRON_SECRET>`. Guarda la foto del ranking de cada aula de los meses que ya terminaron; repetirlo no cambia nada. Si un día falla, la dirección ve el aviso en su inicio y puede cerrar el mes a mano.

### Cómo funciona el front en Vercel

- Vercel detecta Vite, ejecuta `npm run build` y publica `dist/`.
- [`frontend/vercel.json`](../frontend/vercel.json) envía cualquier ruta a `index.html`, para que recargar `/aulas/11/ranking` no dé 404.

## Publicar la demo con datos de prueba

Los datos de prueba están armados alrededor del **29 de noviembre de 2026** (falta la prueba de la semana 4, dos cursos atrasados a propósito, mentorías con sesiones recientes, noviembre todavía abierto). Si se presenta otro día, `FECHA_DEMO=2026-11-29` hace que la API use esa fecha como "hoy": la cabecera, el avance de notas, las alertas, la mentoría, la asistencia y el cierre mensual se ven igual que en la preparación. Sin ella, por ejemplo el 15 de diciembre, los 15 profesores aparecerían con notas atrasadas y el cron cerraría noviembre.

Para la demo no hace falta `CRON_SECRET`: sin ella el cron responde `{ "omitido": true }` sin marcar error.

Pasos (se hacen juntos, porque el paso 2 **borra todo lo que haya en Neon** y lo reemplaza por los datos de prueba):

```bash
# 1. API: fecha de la demo y nueva versión
cd backend
printf '2026-11-29' | npx vercel env add FECHA_DEMO production
npx vercel deploy --prod

# 2. Base de datos de Neon: tablas nuevas y datos de prueba (borra lo anterior)
npx vercel env pull /tmp/neon.env --environment=production
DATABASE_URL="$(grep ^DATABASE_URL_UNPOOLED= /tmp/neon.env | cut -d= -f2- | tr -d '"')" node db/setup.js
rm /tmp/neon.env

# 3. Front
cd ../frontend
npx vercel deploy --prod
```

Después: entrar con cada cuenta de prueba y revisar que cargue, y volver a correr el paso 2 la noche antes de presentar si en los ensayos se cambiaron datos.

## Monitoreo y logs

### Logs de cada petición

La API registra una línea por petición con [pino-http](../backend/src/logger.js):

- método y ruta
- código de respuesta
- tiempo en milisegundos
- id del usuario y su rol
- id de la petición (`x-request-id`)

Además registra eventos importantes: login correcto o fallido, estudiante creado o eliminado, registro creado, actualizado o eliminado, y errores no controlados con su detalle.

Nivel según el resultado: `info` (2xx y 3xx), `warn` (4xx), `error` (5xx).

**Dónde verlos:**

- En la web: vercel.com → proyecto `ranking-impulso-api` → pestaña **Logs**. Se puede filtrar por nivel, ruta o código.
- En la terminal:

```bash
cd backend
npx vercel logs --environment production --since 1h
```

Ejemplo real de producción:

```
04:12:11 [info] POST /api/auth/login → 200 (136 ms)
04:12:11 [info] Login correcto usuario=1
04:12:08 [info] POST /api/estudiantes → 201 (5 ms) usuario=12
04:12:08 [info] Estudiante creado
04:12:07 [warn] POST /api/estudiantes → 409 (6 ms) usuario=12
04:12:09 [info] DELETE /api/estudiantes/334 → 204 (8 ms) usuario=12
```

### Estado de la API

`GET /api/health` responde si la API está activa y si la base de datos contesta. Se puede vigilar con un servicio externo gratuito (por ejemplo UptimeRobot) que avise por correo si deja de responder 200.

## Desarrollo local

Ver la sección *Instalación local* del [README](../README.md). En local, PostgreSQL corre en Docker (`docker compose up -d`, puerto 5433) y los logs se ven en colores en la terminal.
