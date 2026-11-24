# Ranking Impulso

Plataforma web escolar que usa la posición de cada estudiante en el ranking de su aula para decidir **qué apoyo recibe**, no para castigarlo. Proyecto final del curso Desarrollo Full Stack (UTP).

Este repositorio contiene el **flujo principal** del sistema: el tutor inicia sesión, registra los datos del mes de su aula (notas, hábitos y convivencia) y el sistema calcula el Índice Impulso, el ranking y la zona de cada estudiante (Destacada, Avance o Impulso). El resto de módulos está descrito en el informe y en [docs/PLAN.md](docs/PLAN.md).

## URLs en producción

| Parte | URL |
|---|---|
| Front-end (Vercel) | https://ranking-impulso-web.vercel.app |
| API (Vercel) | https://ranking-impulso-api.vercel.app |
| Salud de la API | https://ranking-impulso-api.vercel.app/api/health |

Cuentas de prueba (contraseña `Impulso2026`):

| Correo | Rol |
|---|---|
| tutor.secundaria@impulso.edu.pe | Tutora del aula 3.° B (secundaria) |
| tutor.primaria@impulso.edu.pe | Tutor del aula 5.° A (primaria) |
| director@impulso.edu.pe | Directora, ve las 13 aulas |

Datos de prueba: 13 aulas, 332 estudiantes ficticios y registros de marzo a noviembre de 2026. En noviembre quedan 2 estudiantes pendientes por aula para registrarlos durante la demo.

## Tecnologías

| Capa | Herramientas |
|---|---|
| Front-end | React 19, Vite, Tailwind CSS 4, React Router |
| Back-end | Node.js, Express 5, Zod (validación), JSON Web Token, bcrypt |
| Base de datos | PostgreSQL (driver `pg`, SQL sin ORM) |
| Logs | pino y pino-http (una línea por petición, con id de petición y usuario) |
| Despliegue | Vercel (front y API, dos proyectos), Neon (PostgreSQL), logs de Vercel (monitoreo) |

## Estructura

```
ranking-impulso/
├── backend/
│   ├── api/index.js            entrada de la API en Vercel
│   ├── db/
│   │   ├── schema.sql          tablas del núcleo
│   │   └── setup.js            crea las tablas y carga datos de prueba
│   ├── src/
│   │   ├── index.js            arranque del servidor
│   │   ├── app.js              Express: middlewares y rutas
│   │   ├── config.js           variables de entorno
│   │   ├── db.js               conexión a PostgreSQL
│   │   ├── logger.js           logs de cada petición
│   │   ├── errors.js           respuestas de error en JSON
│   │   ├── validacion.js       reglas de los datos (Zod)
│   │   ├── middleware/auth.js  firma y verificación del JWT, permisos por aula
│   │   ├── routes/             auth, aulas (incluye ranking), estudiantes, registros
│   │   └── services/indice.js  cálculo del índice, ranking y zonas
│   └── test/indice.test.js     pruebas del cálculo
├── frontend/
│   └── src/
│       ├── api.js              cliente HTTP con el token
│       ├── auth.jsx            sesión, ruta privada y cierre por vencimiento
│       ├── components/ui.jsx   botones, campos, modales, avisos
│       └── pages/              Login, Aulas, Ranking, Registros, Estudiantes
├── docs/PLAN.md                plan, alcance y diseño técnico
└── docker-compose.yml          PostgreSQL para desarrollo local
```

## Despliegue

- **Base de datos:** Neon (PostgreSQL), creada desde la integración de Vercel. Vercel entrega `DATABASE_URL` a la API.
- **API:** proyecto `ranking-impulso-api` en Vercel, carpeta `backend/`. Variables: `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `NODE_ENV`, `CORS_ORIGIN`.
- **Front:** proyecto `ranking-impulso-web` en Vercel, carpeta `frontend/`. Variables: `VITE_API_URL`, `VITE_MOSTRAR_CUENTAS_DEMO`.
- **Logs:** pestaña Logs del proyecto de la API en Vercel, o `npx vercel logs --environment production` desde `backend/`.
- **Cargar datos en Neon:** `DATABASE_URL="<url de Neon>" node db/setup.js` (borra y recrea las tablas).

## Instalación local

Requisitos: Node.js 20 o superior y Docker.

```bash
# 1. Base de datos
docker compose up -d

# 2. API (puerto 4000)
cd backend
cp .env.example .env        # cambia JWT_SECRET por una clave larga
npm install
npm run db:setup            # crea tablas y datos de prueba
npm run dev

# 3. Front (puerto 5174), en otra terminal
cd frontend
cp .env.example .env
npm install
npm run dev
```

Abrir http://localhost:5174. Las pruebas del cálculo se ejecutan con `npm test` dentro de `backend/`.

## Endpoints

Todas las rutas, salvo `login` y `health`, exigen el header `Authorization: Bearer <token>`. Un tutor solo puede ver y modificar sus propias aulas.

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/auth/login` | Inicia sesión y devuelve el token JWT |
| GET | `/api/auth/me` | Usuario dueño del token |
| GET | `/api/health` | Estado de la API y la base de datos |
| GET | `/api/aulas` | Aulas del usuario |
| GET | `/api/aulas/:id` | Datos de un aula |
| GET | `/api/aulas/:id/estudiantes` | Estudiantes del aula |
| GET | `/api/aulas/:id/registros?periodo=` | Estudiantes con su registro del mes |
| GET | `/api/aulas/:id/ranking?periodo=` | Índice, puesto y zona, Top 5 y Top mejora |
| GET | `/api/estudiantes/:id` | Un estudiante |
| POST | `/api/estudiantes` | Crear estudiante |
| PUT | `/api/estudiantes/:id` | Editar estudiante |
| DELETE | `/api/estudiantes/:id` | Eliminar estudiante y sus registros |
| GET | `/api/registros/:id` | Un registro mensual con sus notas |
| POST | `/api/registros` | Crear el registro del mes de un estudiante |
| PUT | `/api/registros/:id` | Corregir un registro |
| DELETE | `/api/registros/:id` | Eliminar un registro |
| GET | `/api/cursos?nivel=` | Cursos de primaria o secundaria |
| GET | `/api/periodos` | Meses disponibles |

## Cómo se calcula el índice

Cada componente va de 0 a 100:

- **Rendimiento**: promedio de notas del mes sobre 20; los cursos priorizados valen doble.
- **Mejora**: 50 + 10 por cada punto que subió el promedio respecto al mes anterior (entre 0 y 100).
- **Hábitos**: promedio de asistencia, puntualidad, tareas y hora de lectura.
- **Convivencia**: rúbrica de participación, respeto y trabajo en equipo (1 a 4).

Secundaria: `0.40 R + 0.30 M + 0.20 H + 0.10 C`. Primaria: `0.35 R + 0.30 M + 0.20 H + 0.15 C`.

Zonas: promedio de 13 o menos es **Zona Impulso**; de los demás, los 5 con mayor índice son **Zona Destacada**; el resto, **Zona Avance**.
