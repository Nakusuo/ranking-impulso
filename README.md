# Ranking Impulso

Portal escolar de notas donde los profesores registran la **prueba semanal** de cada curso, el sistema sigue el **avance** de cada estudiante mes a mes y, según ese avance, **propone beneficios e impulsos** para motivarlo. El tutor aprueba cada propuesta y el estudiante ve en su portal sus notas, su progreso y lo que ganó.

El ranking del aula sirve para decidir **qué apoyo recibe** cada estudiante, no para castigarlo: con promedio de 13 o menos entra a la **Zona Impulso** (plan de apoyo con metas cortas); los 5 mejores forman la **Zona Destacada** (reconocimientos y rol de mentor).

Proyecto final del curso **Desarrollo Full Stack (100000S71F)**, Universidad Tecnológica del Perú.

| | |
|---|---|
| **Aplicación** | https://ranking-impulso-web.vercel.app |
| **API** | https://ranking-impulso-api.vercel.app |
| **Estado de la API** | https://ranking-impulso-api.vercel.app/api/health |

Cuentas de prueba (contraseña `Impulso2026`):

| Correo | Rol | Qué ve |
|---|---|---|
| `docente.matematica@impulso.edu.pe` | Profesor | Sus 6 cursos de Matemática: registra notas, ve cada aula, la ficha de cada estudiante y quién necesita reforzamiento |
| `tutor.secundaria@impulso.edu.pe` | Tutora | Aula 3.° B: notas, hábitos, ranking, beneficios, impulsos y observaciones de los profesores |
| `tutor.primaria@impulso.edu.pe` | Tutor | Aula 5.° A; además dicta sus cursos (en primaria el tutor enseña casi todo) |
| `estudiante.secundaria@impulso.edu.pe` | Estudiante | Fernanda, 3.° B, en Zona Impulso y mejorando |
| `estudiante.primaria@impulso.edu.pe` | Estudiante | 5.° A, Zona Destacada (en primaria no ve su número de puesto) |
| `director@impulso.edu.pe` | Directora | Las 13 aulas, el panel del colegio, el avance de notas y la auditoría |
| `subdireccion.primaria@impulso.edu.pe` | Subdirectora | Lo mismo que la dirección, solo en primaria (sin la configuración del colegio) |
| DNI `40000261` (o `familia@impulso.edu.pe`) | Familia | Padre de Fernanda (3.° B) y de Alessandro (5.° A) |

![Ranking de un aula con la distribución por zonas y la evolución mensual](docs/capturas/03-ranking.png)

## Qué hace

```mermaid
flowchart LR
    P["Profesor<br/>registra la prueba semanal"] --> N["Notas del mes<br/>promedio por curso"]
    T1["Tutor<br/>registra hábitos y convivencia"] --> I
    N --> I["Índice Impulso<br/>ranking y zona"]
    I --> B["El sistema propone<br/>beneficios e impulsos"]
    B --> T2["El tutor<br/>aprueba o descarta"]
    T2 --> E["Estudiante<br/>ve notas, avance y beneficios"]
```

| Rol | Puede |
|---|---|
| **Profesor de curso** | Registrar las notas de cada curso que dicta en un registro tipo hoja de cálculo (pruebas, tareas, exposiciones y exámenes, cada tipo con su peso), pasar la asistencia diaria y pedir la corrección de una nota de un bimestre cerrado. Ver cada aula donde enseña, la ficha de cada estudiante en su curso, quién necesita reforzamiento, y dejar observaciones para el tutor |
| **Tutor de aula** | Es un docente con un aula a cargo. Ver las notas de su aula, registrar hábitos y convivencia, ver el ranking, aprobar o descartar beneficios, asignar impulsos (metas cortas), gestionar e importar estudiantes desde Excel, leer las observaciones de los profesores, atender las alertas tempranas (quién bajó de 13 o falta mucho) y llevar la mentoría par con sus sesiones |
| **Estudiante** | Ver sus notas, su libreta del bimestre (AD, A, B, C), su asistencia, su promedio mes a mes, su zona, sus impulsos y los beneficios que ganó |
| **Familia (apoderado)** | Entrar con su DNI y ver a cada hijo: su avance explicado en simple, notas, asistencia, metas, beneficios, consejos para casa, libreta en PDF y mensajes del tutor |
| **Dirección** | Todo lo del tutor en todas las aulas, consultar años anteriores, el panel del colegio (promedio, zonas, evolución y comparación por aula, grado y curso), qué profesores tienen notas atrasadas, la auditoría de quién cambió cada nota, y administrar el colegio: datos, año escolar con bimestres o trimestres, cursos, aulas con su tutor y sus profesores, cuentas del personal y el cambio de año (quién pasa de grado) |
| **Todos** | Al entrar ven sus pendientes. Si olvidan su contraseña, la piden desde el login y el colegio les da una temporal, que deben cambiar al entrar |
| **Subdirección** | Lo mismo que la dirección, pero solo en su nivel (primaria o secundaria) y sin la configuración del colegio. Decide las correcciones de notas de su nivel |

Cada colegio usa su propia instalación. Cada año escolar tiene sus aulas y sus matrículas, así el historial de años anteriores se conserva y queda en solo lectura cuando el año cierra.

**Beneficios que el sistema propone** (según el manual del proyecto):

| Para quién | Beneficios |
|---|---|
| Top 5 del mes | Diploma del mes, insignia Destacado, rol de mentor par; en primaria, elegir una actividad del aula |
| Top 5 de mayor mejora | Mención Top mejora (también puede ganarla alguien de la Zona Impulso) |
| Quien sale de la Zona Impulso | Insignia Superación |
| Zona Impulso | Plan de apoyo, reforzamiento en su curso más bajo, mentor asignado e **impulsos** sugeridos según sus notas y hábitos |
| Primaria | Lector del mes (mayor constancia en la hora de lectura) |
| Cierre del año | Media beca (Top 5 del año), descuento en la pensión (quien más mejoró), orientación COAR (secundaria desde 2.°) y orientación universitaria (4.° y 5.°) |

Lo aprobado ya no se quita aunque el estudiante baje después. Las becas se deciden con el promedio de todo el año, así un mal mes no hace perder un beneficio grande.

Cada mes se cierra solo: al terminar, se guarda la foto del ranking de cada aula (cron de Vercel). Lo que queda fuera (avisos por correo o WhatsApp) está en [docs/PLAN.md](docs/PLAN.md).

## Documentación

| Documento | Contenido |
|---|---|
| [Plan y alcance](docs/PLAN.md) | Módulos del sistema completo, qué se programa y qué no, cronograma |
| [Arquitectura](docs/ARQUITECTURA.md) | Diagrama cliente-servidor, flujo de una petición, estructura de carpetas |
| [API](docs/API.md) | Todos los endpoints con ejemplos de petición y respuesta |
| [Base de datos](docs/BASE_DE_DATOS.md) | Diagrama entidad-relación, tablas y reglas |
| [Cálculo del índice](docs/CALCULO_DEL_INDICE.md) | Fórmula, zonas y un ejemplo resuelto paso a paso |
| [Beneficios e impulsos](docs/BENEFICIOS.md) | Reglas que proponen cada beneficio, impulsos sugeridos y decisiones del tutor |
| [Seguridad](docs/SEGURIDAD.md) | Login con JWT, protección de rutas en front y back, permisos por aula |
| [Despliegue y monitoreo](docs/DESPLIEGUE.md) | Vercel, Neon, variables de entorno, publicar la demo y logs |
| [Guía para exponer](docs/DEMO.md) | Recorrido de la presentación con cada cuenta de prueba |
| Presentación del producto | Página pública en `/presentacion` (código en [frontend/src/pages/presentacion/](frontend/src/pages/presentacion/)): clic o flechas para avanzar, F para pantalla completa |
| [Cómo contribuir](docs/CONTRIBUIR.md) | Ramas, commits y Pull Requests para el equipo |

## Tecnologías

| Capa | Herramientas |
|---|---|
| Front-end | React 19, Vite, Tailwind CSS 4, React Router |
| Back-end | Node.js, Express 5, Zod, JSON Web Token, bcrypt |
| Base de datos | PostgreSQL (driver `pg`, SQL sin ORM) |
| Logs | pino y pino-http |
| Despliegue | Vercel (front y API), Neon (PostgreSQL) |
| Pruebas | `node:test` para el cálculo del índice y las reglas de beneficios |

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
| `backend/` | `npm test` | Pruebas del índice y de los beneficios |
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

| Estudiante: mi avance | Tutor: beneficios e impulsos |
|---|---|
| ![Mi avance](docs/capturas/10-estudiante-avance.png) | ![Beneficios](docs/capturas/11-tutor-beneficios.png) |
| **Profesor: mis cursos** | **Profesor: registrar la prueba semanal** |
| ![Mis cursos](docs/capturas/12-profesor-cursos.png) | ![Registrar prueba](docs/capturas/13-profesor-prueba.png) |
| **Tutor: notas del aula** | **Estudiante: mis notas** |
| ![Notas del aula](docs/capturas/14-tutor-notas.png) | ![Mis notas](docs/capturas/15-estudiante-notas.png) |
| **Ranking del aula** | **Login** |
| ![Ranking](docs/capturas/03-ranking.png) | ![Login](docs/capturas/01-login.png) |

## Datos de prueba

Todos los nombres son ficticios. `npm run db:setup` genera siempre los mismos datos:

- El colegio I.E. Impulso con el año escolar 2026 (marzo a noviembre, en bimestres).
- 13 aulas (7 de primaria y 6 de secundaria), 327 estudiantes con su cuenta y DNI ficticio, 13 tutores, 8 profesores de secundaria, una directora y una subdirectora de primaria.
- 4 pruebas semanales por curso y mes, de marzo a noviembre de 2026, con temas reales de cada curso (3142 pruebas, unas 78 mil notas). Las notas de noviembre ya aparecen en la auditoría.
- Dos casos de notas atrasadas: el tutor de 2.° A de primaria no registró Arte ni Educación Física en noviembre, y el profesor de Inglés no registró la semana 3 en 4.° A y 5.° A de secundaria.
- Tres observaciones de profesores para la tutora de 3.° B (dos sin leer).
- Los meses de marzo a octubre ya cerrados con la foto de su ranking (noviembre se cierra solo el 1 de diciembre).
- Tres mentorías en 3.° B (Fernanda con un compañero del Top 5) y dos pedidos de contraseña por atender.
- Hábitos y convivencia de cada mes.
- Tipos de evaluación con su peso (prueba semanal 40, tarea 20, exposición 15, examen bimestral 25). Los bimestres 1 a 3 ya están cerrados y el 4 sigue abierto, para probar las correcciones.
- Historial de beneficios aprobados o descartados y de impulsos logrados o no, de marzo a octubre, generado con las mismas reglas de la aplicación.
- Para la demostración en noviembre: falta la prueba de la semana 4 en todos los cursos, quedan 2 estudiantes por aula sin hábitos registrados y los beneficios del mes están por revisar.
