# Ranking Impulso

Plataforma web escolar que usa la posición de cada estudiante en el ranking de su aula para decidir **qué apoyo recibe**, no para castigarlo. Quienes tienen promedio de 13 o menos entran a la **Zona Impulso** (plan de apoyo); los 5 mejores del aula forman la **Zona Destacada** (reconocimiento y rol de mentor).

Proyecto final del curso **Desarrollo Full Stack (100000S71F)**, Universidad Tecnológica del Perú.

| | |
|---|---|
| **Aplicación** | https://ranking-impulso-web.vercel.app |
| **API** | https://ranking-impulso-api.vercel.app |
| **Estado de la API** | https://ranking-impulso-api.vercel.app/api/health |

Cuentas de prueba (contraseña `Impulso2026`):

| Correo | Qué ve |
|---|---|
| `tutor.secundaria@impulso.edu.pe` | Su aula, 3.° B de secundaria |
| `tutor.primaria@impulso.edu.pe` | Su aula, 5.° A de primaria |
| `director@impulso.edu.pe` | Las 13 aulas del colegio |

![Ranking de un aula con la distribución por zonas y la evolución mensual](docs/capturas/03-ranking.png)

## Qué hace

Este repositorio contiene el **flujo principal** del sistema, construido de punta a punta:

1. El tutor inicia sesión (JWT) y ve un resumen de su aula.
2. Registra los datos del mes de cada estudiante: notas por curso, asistencia, puntualidad, tareas, hora de lectura y una rúbrica de convivencia.
3. El sistema calcula el **Índice Impulso** (0 a 100), ordena el ranking y asigna la zona: Destacada, Avance o Impulso.
4. El tutor ve el Top 5, el Top de mayor mejora, la distribución por zonas y cómo cambia la Zona Impulso mes a mes.
5. Puede crear, editar y eliminar estudiantes y registros; el ranking se recalcula al instante.

El resto de la plataforma (planes de apoyo, mentorías, reconocimientos, panel del director, notificaciones) está descrito en el informe y en [docs/PLAN.md](docs/PLAN.md), pero no se programa en este alcance.

## Documentación

| Documento | Contenido |
|---|---|
| [Plan y alcance](docs/PLAN.md) | Módulos del sistema completo, qué se programa y qué no, cronograma |
| [Arquitectura](docs/ARQUITECTURA.md) | Diagrama cliente-servidor, flujo de una petición, estructura de carpetas |
| [API](docs/API.md) | Todos los endpoints con ejemplos de petición y respuesta |
| [Base de datos](docs/BASE_DE_DATOS.md) | Diagrama entidad-relación, tablas y reglas |
| [Cálculo del índice](docs/CALCULO_DEL_INDICE.md) | Fórmula, zonas y un ejemplo resuelto paso a paso |
| [Seguridad](docs/SEGURIDAD.md) | Login con JWT, protección de rutas en front y back, permisos por aula |
| [Despliegue y monitoreo](docs/DESPLIEGUE.md) | Vercel, Neon, variables de entorno y logs |
| [Cómo contribuir](docs/CONTRIBUIR.md) | Ramas, commits y Pull Requests para el equipo |

## Tecnologías

| Capa | Herramientas |
|---|---|
| Front-end | React 19, Vite, Tailwind CSS 4, React Router |
| Back-end | Node.js, Express 5, Zod, JSON Web Token, bcrypt |
| Base de datos | PostgreSQL (driver `pg`, SQL sin ORM) |
| Logs | pino y pino-http |
| Despliegue | Vercel (front y API), Neon (PostgreSQL) |
| Pruebas | `node:test` para el cálculo del índice |

## Instalación local

Requisitos: Node.js 20 o superior y Docker.

```bash
git clone https://github.com/Nakusuo/ranking-impulso.git
cd ranking-impulso

# 1. Base de datos PostgreSQL en Docker (puerto 5433)
docker compose up -d

# 2. API en http://localhost:4000
cd backend
cp .env.example .env          # cambia JWT_SECRET por una clave larga
npm install
npm run db:setup              # crea las tablas y carga los datos de prueba
npm run dev

# 3. Front en http://localhost:5174 (en otra terminal)
cd frontend
cp .env.example .env
npm install
npm run dev
```

Comandos útiles:

| Dónde | Comando | Qué hace |
|---|---|---|
| `backend/` | `npm run dev` | API con recarga automática |
| `backend/` | `npm test` | Pruebas del cálculo del índice |
| `backend/` | `npm run db:setup` | Borra y recrea las tablas con datos de prueba |
| `frontend/` | `npm run dev` | Front con recarga automática |
| `frontend/` | `npm run build` | Versión de producción en `dist/` |

## Estructura

```
ranking-impulso/
├── backend/                  API REST (Express)
│   ├── api/index.js          entrada para Vercel (función serverless)
│   ├── db/schema.sql         tablas del núcleo
│   ├── db/setup.js           crea las tablas y genera datos de prueba
│   ├── src/                  app, rutas, seguridad, cálculo del índice
│   └── test/                 pruebas automáticas
├── frontend/                 aplicación web (React)
│   ├── public/               icono y captura del login
│   └── src/                  páginas, componentes y cliente de la API
├── docs/                     documentación y capturas
└── docker-compose.yml        PostgreSQL para desarrollo
```

El detalle de cada carpeta está en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

## Capturas

| Inicio del tutor | Registro del mes |
|---|---|
| ![Inicio](docs/capturas/02-inicio.png) | ![Registro del mes](docs/capturas/05-registro.png) |
| **Validación del formulario** | **Vista de la directora** |
| ![Formulario con errores](docs/capturas/06-formulario-validacion.png) | ![Directora](docs/capturas/08-directora.png) |
| **Login** | **Celular** |
| ![Login](docs/capturas/01-login.png) | <img src="docs/capturas/09-celular-ranking.png" alt="Ranking en celular" width="260"> |

## Datos de prueba

Todos los nombres son ficticios. `npm run db:setup` genera siempre los mismos datos:

- 13 aulas (7 de primaria y 6 de secundaria), cada una con su tutor.
- 332 estudiantes, entre 22 y 29 por aula.
- Registros de marzo a noviembre de 2026 con los cursos de cada nivel.
- Cada estudiante tiene su nivel, cursos fuertes y débiles y una tendencia; quienes reciben apoyo tienden a mejorar, por eso la Zona Impulso baja de 29,5 % en marzo a cerca de 23 % en noviembre.
- En noviembre quedan 2 estudiantes por aula sin registrar, para hacerlo en vivo durante la demostración.
