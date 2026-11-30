# Ranking Impulso: plan del proyecto final (Desarrollo Full Stack, UTP)

Este plan junta dos documentos:

- **Manual del proyecto** (Ranking Impulso): describe el sistema completo.
- **Consigna del curso**: pide documentar todo el sistema, pero programar **un solo flujo principal** de punta a punta, desplegarlo en la nube, protegerlo con JWT y tener logs y Git colaborativo.

La regla que manda todo el plan: **el manual completo va al informe; al código va solo el núcleo.**

---

## 1. Qué tenemos y qué falta

| Lo que pide la consigna | Lo que ya tenemos | Lo que falta |
|---|---|---|
| 1.1 Problemática educativa | Manual: "El problema que resuelve" + Plan Nacional 2026-2031 | Pasarlo al formato del informe |
| 1.2 Propuesta de plataforma | Manual: idea, principios, zonas, plan de apoyo, beneficios | Resumirlo |
| 1.3 Mapa de módulos | Disperso en el manual (actores, análisis, tecnologías) | Listarlo como módulos (sección 2 de este plan) |
| 2.1 Flujo principal (core) | No está definido | Elegido en la sección 3 |
| 2.2 Matriz de alcance | No existe | Sección 4 de este plan |
| 3.1 Stack | Manual: Next.js + NestJS + PostgreSQL (propuesta a escala real) | Stack del núcleo (sección 5) |
| 3.2 Diagrama de arquitectura | Manual: diagrama general | Diagrama solo del núcleo |
| 3.3 Modelo de base de datos | No existe | Sección 6 |
| 4.1 a 4.4 Evidencias (JWT, endpoints, capturas, despliegue, logs, Git) | Nada | Se generan al programar y desplegar |
| 5. Conclusiones y trabajo futuro | Manual: fases de implementación | Escribir al final |
| Repositorio con README y commits de todo el equipo | Nada | Crear repo y repartir tareas |
| URLs en vivo (front y back) | Nada | Desplegar |

---

## 2. Mapa de módulos del sistema completo (para el informe)

| # | Módulo | Qué hace | Estado |
|---|---|---|---|
| M1 | Usuarios y acceso | Login con JWT y 4 roles: dirección, tutor, profesor, estudiante | Programado |
| M2 | **Pruebas semanales** | El profesor registra la nota de la prueba semanal de cada curso | **Programado (núcleo)** |
| M3 | **Índice Impulso y ranking** | Promedio del mes, índice, puesto y zona por aula | **Programado (núcleo)** |
| M4 | **Beneficios e impulsos** | El sistema propone beneficios y metas; el tutor aprueba | **Programado (núcleo)** |
| M5 | **Portal del estudiante** | Notas, avance, zona, impulsos y beneficios ganados | **Programado (núcleo)** |
| M6 | Hábitos y convivencia | Registro mensual del tutor | Programado |
| M7 | Mentoría par con seguimiento | Asignar mentor del Top 5 y registrar sesiones | Programado (Parte 5) |
| M8 | Vista de la familia | Reporte mensual y guía para padres | Programado (Parte 3) |
| M9 | Panel del director | Indicadores de todo el colegio y comparación entre años | Programado (Parte 4) |
| M10 | Alertas tempranas | Aviso a tutores: quién bajó de 13 o acumula faltas | Programado (Parte 5, dentro del sistema) |
| M11 | Notificaciones | Correo y WhatsApp a familias y tutores | Solo documentado |
| M12 | Importación de notas | Carga de Excel del SIAGIE | Parcial (importa estudiantes y exporta notas) |
| M13 | Seguridad y auditoría | Registro de accesos (Ley 29733) | Parcial (auditoría de notas; accesos pendiente) |

## 3. Flujo principal elegido (core)

**"De la prueba semanal al beneficio": el profesor registra notas, el sistema mide el avance y propone beneficios, el tutor los aprueba y el estudiante los ve."**

Por qué este flujo:

- Es la idea del proyecto de punta a punta: un portal de notas que, según el avance, motiva con beneficios e impulsos.
- Todo lo demás (mentorías, familias, alertas, notificaciones) depende de estas notas y de estas decisiones.
- Tiene CRUD completo (pruebas con sus notas, hábitos, estudiantes, impulsos), listados interactivos y formularios.
- Se demuestra en 15 minutos con 3 cuentas: profesor, tutora y estudiante.

### El flujo paso a paso (lo que se mostrará en la sustentación)

1. **Profesor** (`docente.matematica`): entra, ve sus cursos y registra la prueba de la semana 4 de Matemática en 3.° B.
2. **Tutora** (`tutor.secundaria`): ve la tabla de notas del aula con la semana 4 ya incluida.
3. Registra los hábitos y la convivencia de un alumno pendiente.
4. Abre el **ranking**: índice, puesto y zona de cada alumno, dona de zonas y evolución mensual.
5. Abre **Beneficios**: el sistema propone diploma, insignias, mentor, plan de apoyo, reforzamiento y, por ser cierre del año, becas y orientación COAR. Aprueba algunos y descarta otro.
6. A una alumna de la Zona Impulso le agrega un **impulso** sugerido.
7. **Estudiante** (`estudiante.secundaria`): ve sus notas semanales, su promedio mes a mes con la meta de 13, sus impulsos y los beneficios aprobados.

## 4. Matriz de alcance (qué se documenta y qué se programa)

| Módulo / funcionalidad | En el informe | En código y despliegue |
|---|---|---|
| Login con JWT, 4 roles, rutas protegidas en front y back | Documentado técnicamente | **100% programado, integrado y desplegado** |
| Pruebas semanales: CRUD de pruebas y sus notas (profesor) | Documentado técnicamente | **100% programado, integrado y desplegado** |
| Índice Impulso, ranking, zonas, Top 5, Top mejora y evolución | Documentado técnicamente | **100% programado, integrado y desplegado** |
| Beneficios del mes y anuales: propuestas, aprobar, descartar, deshacer | Documentado técnicamente | **100% programado, integrado y desplegado** |
| Impulsos (metas cortas): sugeridos, CRUD y estado | Documentado técnicamente | **100% programado, integrado y desplegado** |
| Portal del estudiante (avance, notas, beneficios) | Documentado técnicamente | **100% programado, integrado y desplegado** |
| Hábitos y convivencia del mes (tutor) y CRUD de estudiantes | Documentado técnicamente | **100% programado, integrado y desplegado** |
| Logs de la API y endpoint de salud | Documentado técnicamente | **Programado y desplegado** |
| Mentoría par con registro de sesiones | Documentado técnicamente | Programado en la ampliación (Parte 5) |
| Vista y reporte para la familia | Documentado técnicamente | Programado en la ampliación (Parte 3) |
| Panel del director con indicadores del colegio | Documentado técnicamente | Programado en la ampliación (Parte 4) |
| Alertas tempranas y notificaciones (correo, WhatsApp) | Documentado técnicamente | Alertas dentro del sistema programadas (Parte 5); correo y WhatsApp fuera de alcance |
| Importación desde SIAGIE | Descrito a nivel conceptual | Parcial: importa estudiantes desde Excel y exporta notas (Partes 1 y 2) |
| Cierre mensual automático (cron) | Documentado técnicamente | Programado en la ampliación (Parte 5): cron diario de Vercel |
| Exámenes en línea dentro del portal | Descrito a nivel conceptual | No implementado: la prueba se rinde en clase y el profesor registra la nota |

## 5. Stack del núcleo

El manual propone Next.js + NestJS para la versión a escala real. Para el núcleo de 2 semanas se usa algo más liviano que el equipo pueda explicar con soltura en la sustentación. En el informe se presenta así: "stack del núcleo" y "stack propuesto a escala real".

| Capa | Herramienta | Dónde se despliega (gratis) |
|---|---|---|
| Front-end | React + Vite + Tailwind CSS + React Router | Vercel (proyecto 1) |
| Back-end | Node.js + Express (API REST) | Vercel (proyecto 2, como función serverless) |
| Base de datos | PostgreSQL con el driver `pg` y SQL escrito a mano (un archivo `schema.sql` y un script de datos de prueba). Sin ORM: menos piezas y más fácil de explicar | Neon (en local: Docker) |
| Seguridad | JWT (`jsonwebtoken`) + contraseñas con `bcrypt` | En la API |
| Validación | Zod (en la API) | En la API |
| Logs y monitoreo | `pino-http` (un log por petición) + panel de logs de Vercel + `/api/health` | Vercel |
| Versiones | Git + GitHub (un solo repositorio con `frontend/`, `backend/` y `docs/`) | GitHub |

Se cambió Render por Vercel para la API: así basta con dos cuentas (Vercel y Neon) y la API no "se duerme" como en el plan gratis de Render.

### Arquitectura del núcleo

```
Navegador (React en Vercel)
   │  fetch asíncrono + header "Authorization: Bearer <token>"
   ▼
API Express (Vercel, función serverless)
   ├─ /api/auth/login  → valida usuario y contraseña, firma el JWT
   ├─ middleware JWT   → revisa el token en cada ruta privada
   ├─ rutas CRUD       → estudiantes, registros
   ├─ servicio índice  → calcula índice, ranking y zonas
   └─ pino-http        → logs de cada petición (visibles en Vercel)
   │  consultas SQL (pg)
   ▼
PostgreSQL (Neon)
```

---

## 6. Modelo de base de datos

12 tablas programadas: `usuarios`, `aulas`, `estudiantes`, `cursos`, `asignaciones`, `periodos`, `pruebas`, `notas_prueba`, `registros_mensuales`, `beneficios`, `decisiones_beneficio`, `metas`. El diagrama y las reglas están en [BASE_DE_DATOS.md](BASE_DE_DATOS.md).

## 7. Cómo se calcula el índice (versión que se programa)

Todo se lleva a escala de 0 a 100.

| Componente | Cálculo |
|---|---|
| **R** Rendimiento | Promedio de cada curso con sus pruebas semanales; luego promedio de cursos con los priorizados al doble. `R = promedio / 20 × 100` |
| **M** Mejora | Diferencia con el promedio del mes anterior. `M = 50 + diferencia × 10`, limitado entre 0 y 100. Mantenerse = 50; subir 5 puntos o más = 100. Primer mes sin historial = 50 |
| **H** Hábitos | Promedio de asistencia %, puntualidad %, tareas % y lectura % |
| **C** Convivencia | Rúbrica de 3 criterios de 1 a 4. `C = (suma − 3) / 9 × 100` |

**Pesos según nivel** (del manual):

- Secundaria: `Índice = 0.40 R + 0.30 M + 0.20 H + 0.10 C`
- Primaria: `Índice = 0.35 R + 0.30 M + 0.20 H + 0.15 C`

**Zonas:**

1. Promedio de 13 o menos → **Zona Impulso**.
2. De los demás, los 5 con mayor índice → **Zona Destacada**.
3. El resto → **Zona Avance**.
4. Empate en el índice: gana el de mayor promedio.

**Top mejora:** los 5 que más subieron su promedio respecto al mes anterior (solo si subieron).

---

## 8. Endpoints de la API

32 endpoints REST. La lista completa con ejemplos está en [API.md](API.md). Los del núcleo:

| Método | Ruta | Qué hace |
|---|---|---|
| POST | `/api/auth/login` | Login, devuelve el JWT |
| GET, POST, PUT, DELETE | `/api/pruebas` | Pruebas semanales y sus notas (profesor) |
| GET | `/api/aulas/:id/notas` | Notas del aula por curso (tutor) |
| GET | `/api/aulas/:id/ranking` | Índice, puesto y zona |
| GET | `/api/aulas/:id/beneficios` | Propuestas, decisiones e impulsos |
| PUT | `/api/beneficios/decision` | Aprobar, descartar o deshacer |
| POST, PUT, DELETE | `/api/metas` | Impulsos |
| GET | `/api/mi-avance` | Portal del estudiante |

## 9. Pantallas del front-end

| Rol | Pantallas |
|---|---|
| Todos | Login en dos paneles con cuentas de prueba |
| Profesor | Mis cursos; pruebas de un curso con formulario de notas |
| Tutor y dirección | Inicio con indicadores; por aula: Ranking, Notas, Hábitos del mes, Beneficios, Estudiantes |
| Estudiante | Mi avance, Mis notas, Beneficios e impulsos |

Menú lateral según el rol (desplegable en celular). Solo modo claro.

## 10. Cronograma (modo rápido)

Semana 17 es esta semana (avance) y la Semana 18 es la siguiente (sustentación). El código va primero y el informe después, con capturas del sistema real.

| Cuándo | Tarea | Resultado |
|---|---|---|
| Etapa 1 | Repo, base de datos local (Docker), `schema.sql`, datos de prueba, API completa (login, CRUD, ranking, logs) y pruebas del cálculo | API funcionando en local |
| Etapa 2 | Front completo: login, aulas, estudiantes, registro del mes, ranking | Flujo de punta a punta en local |
| Etapa 3 | Crear cuentas (Vercel y Neon) y desplegar | URLs en vivo, **listo para la Semana 17** |
| Semana 17 | Presentación preliminar + correcciones que pida el docente | — |
| Semana 18 | Informe PDF, README final, commits del equipo, ensayo de la demo | Entrega y sustentación |

Las cuentas en la nube las crea el usuario (piden correo y confirmación); el resto lo prepara Claude.

---

## 11. Reparto de trabajo y Git

La consigna evalúa que **todos** los integrantes tengan commits. Cada persona debe hacer sus commits desde su propia cuenta de GitHub; no sirve que una sola persona suba todo.

El código principal lo avanza un integrante. Para no perder puntos en el criterio 4 ("solo un integrante concentra los commits"), los otros dos suben trabajo real desde su propia cuenta. Son tareas cortas que se hacen al final:

| Integrante | Parte que sube desde su cuenta |
|---|---|
| 1 (avanza el código) | Back-end, front-end, despliegue |
| 2 | Datos de prueba ampliados (`seed`), sección de endpoints del README, pruebas manuales con evidencia |
| 3 | Ajustes de textos e interfaz, sección de instalación del README, capturas para el informe |

Cada uno necesita una cuenta de GitHub agregada como colaborador del repositorio.

Forma de trabajo: una rama por tarea (`feat/login`, `feat/ranking`…), Pull Request a `main` y mensajes de commit en español.

---

## 12. Cómo se arma el informe (de dónde sale cada sección)

| Sección del informe | Fuente |
|---|---|
| Portada | Datos del equipo y del docente |
| 1.1 Problemática | Manual: "El problema que resuelve" + "Contexto" |
| 1.2 Propuesta | Manual: "La idea", "Principios", "Cómo funciona", "Plan de apoyo" |
| 1.3 Mapa de módulos | Sección 2 de este plan |
| 2.1 Flujo principal | Sección 3 |
| 2.2 Matriz de alcance | Sección 4 |
| 3.1 a 3.3 Diseño técnico | Secciones 5, 6 y 7 + diagramas |
| 4.1 a 4.4 Evidencias | Capturas reales del sistema desplegado, logs de Vercel, enlace al repo |
| 5. Conclusiones y trabajo futuro | Al final, con lo aprendido + módulos M3 a M12 y las fases del manual |

---

## 13. Decisiones

| Tema | Decisión |
|---|---|
| Idea central | Portal de notas con prueba semanal; según el avance se proponen beneficios e impulsos |
| Prueba semanal | Se rinde en clase; el profesor registra la nota en el portal |
| Beneficios | El sistema propone y el tutor aprueba; lo aprobado no se quita |
| Estudiantes | Tienen su propio acceso; en primaria no ven su número de puesto |
| Equipo | 3 integrantes (nombres pendientes) |
| Fechas | Semana 17 = esta semana, Semana 18 = la siguiente |
| Stack | React + Vite + Tailwind / Express / PostgreSQL con `pg` (sección 5) |
| Regla de zonas | Promedio ≤ 13 siempre es Zona Impulso; el Top 5 se elige entre los demás. Se puede ajustar luego |
| Fórmula de mejora | +1 punto de promedio = +10 en M (sección 7). Se puede ajustar luego |
| Datos de la demo | 13 aulas, 327 estudiantes con cuenta, 8 profesores, 4 pruebas semanales por curso y mes de marzo a noviembre de 2026; en noviembre falta la semana 4 |
| Despliegue | Front y API en Vercel (dos proyectos), base de datos en Neon |
| Interfaz | Solo modo claro |

Pendiente: nombres de los integrantes y sus cuentas de GitHub.

---

## Ampliación: el sistema para el uso diario de un colegio (desde 2026-11-29)

Objetivo: que un colegio lo use todo el año con notas 100 % digitales, que los padres vean el avance de sus hijos, que la dirección tenga la vista global y que cada docente vea sus aulas. Cada colegio tiene su propia instalación (no es una plataforma central para varios colegios).

| Parte | Historias de usuario | Estado |
|---|---|---|
| 1. Configuración del colegio y del año | HU-02 configurar colegio, año, bimestres o trimestres y cursos; HU-03 aulas y tutores; HU-04 profesores por curso; HU-05 importar estudiantes desde Excel; HU-06 cerrar el año y pasar de grado | Programada |
| 2. Notas y asistencia digitales | HU-07 tipos de evaluación con peso; HU-08 registro rápido tipo Excel; HU-09 asistencia diaria; HU-10 libreta del bimestre (AD/A/B/C); HU-11 cierre del bimestre con correcciones autorizadas; HU-12 exportar para el SIAGIE | Programada |
| 3. Portal de padres | HU-14 ver notas, asistencia y avance de su hijo; HU-16 impulsos y cómo ayudar en casa; HU-17 libreta en PDF; HU-18 mensajes del tutor; HU-19 vincular apoderados | Programada |
| 4. Panel de dirección y vista del docente | HU-20 panel del colegio; HU-21 comparar aulas, grados y cursos; HU-22 notas atrasadas por docente; HU-23 subdirección por nivel; HU-25 auditoría de cambios de notas; HU-26 a HU-29 el docente ve sus aulas, la ficha del estudiante, quién va mal y deja observaciones | Programada |
| 5. Automatizaciones | HU-30 alertas tempranas; HU-31 cierre mensual automático; HU-32 pendientes en el inicio; HU-33 mentoría con seguimiento; HU-34 recuperar contraseña y cambio en el primer ingreso | Programada |

Decisiones de la Parte 1:

- El tutor ya no es un rol aparte: es un `DOCENTE` con un aula a cargo (`aulas.tutor_id`). Así cualquier profesor puede ser tutor y dictar cursos a la vez.
- Cada año escolar tiene sus aulas; los estudiantes se vinculan por `matriculas` (una por año). Un año pasa por preparación, activo y cerrado (solo lectura).
- Las cuentas nuevas reciben una contraseña temporal que se muestra una sola vez (y se puede descargar en CSV). El cambio obligatorio en el primer ingreso llega en la Parte 5 (la columna `debe_cambiar_password` ya existe).

Decisiones de la Parte 2:

- La tabla `pruebas` guarda todas las evaluaciones; cada una tiene un tipo con peso. El promedio de un curso combina los tipos por peso (no promedia todas las notas juntas).
- El registro tipo Excel guarda cada celda al salir de ella. Los bimestres cerrados solo cambian con una corrección que aprueba la dirección; todo pedido queda registrado (es la base de la auditoría de la HU-25).
- La asistencia diaria es por aula. Reemplaza el porcentaje que escribe el tutor cuando el estudiante tiene al menos 5 días registrados en el mes, para que un mes recién empezado no se deforme.
- La libreta redondea al entero y usa la escala AD, A, B, C del Currículo Nacional. El Excel es una ayuda para pasar las notas al SIAGIE, no el formato oficial de importación.

Decisiones de la Parte 3:

- Los apoderados son usuarios con rol `APODERADO` y entran con su DNI (el correo es opcional). Un apoderado puede tener varios hijos y un estudiante varios apoderados (`vinculos_familia`).
- La familia ve lo mismo que el estudiante (mismo servicio `services/portal.js`), sin nombres de otros estudiantes, más la asistencia y consejos para casa.
- La libreta en PDF usa la impresión del navegador ("Guardar como PDF") con estilos de impresión: no suma librerías y sirve igual para imprimirla en papel.
- Los mensajes van del colegio a las familias, con aviso de leído. Las respuestas de la familia quedan fuera por ahora.

Decisiones de la Parte 4:

- La subdirección es un rol propio (`SUBDIRECTOR`) con un nivel (`usuarios.nivel`). Ve como la dirección, pero solo las aulas, el panel, el avance de notas, la auditoría y las correcciones de su nivel. Ve las notas sin editarlas y no entra a la configuración del colegio.
- La API lee el usuario de la base en cada petición (rol, nivel y si sigue activo). Así una cuenta desactivada pierde el acceso al instante, sin esperar a que venza su token (era un pendiente de la Parte 1).
- El panel del colegio calcula las zonas con el ranking de cada aula (el Top 5 es por aula) y pondera el promedio por la cantidad de evaluados. Compara por aula, por grado (juntando secciones) y por curso.
- Notas atrasadas: un curso está atrasado si pasan más de 10 días sin una evaluación nueva, e incompleto si una evaluación del mes deja sin nota a más de la décima parte del aula (las faltas a una prueba son normales).
- Auditoría: cada nota que se pone, cambia o quita queda en `auditoria_notas` con quién y cuándo, dentro de la misma transacción que la guarda. Guarda copia del aula, el curso y el tema, para que el historial siga legible aunque la evaluación se borre. Los datos de prueba anotan las notas de noviembre.
- Reforzamiento por curso: urgente si el promedio del mes en el curso es C (menor que 10,5); refuerzo si es de 13 o menos (la misma línea de la Zona Impulso) o si bajó 2 puntos o más respecto al mes anterior. Se puede ajustar en `services/seguimiento.js`.
- Las observaciones van del profesor al tutor del aula (académica, conducta o logro). Solo el tutor las marca como leídas; la familia no las ve.

Decisiones de la Parte 5:

- Contraseñas: quien entra con una contraseña temporal (cuenta nueva o restablecida) no puede usar nada hasta elegir la suya; la API lo exige, no solo la pantalla. "Olvidé mi contraseña" no envía correos (los avisos por correo y WhatsApp quedaron fuera): deja un pedido que atiende la dirección, la subdirección del nivel o el tutor del aula, y la respuesta es la misma exista o no la cuenta.
- Cierre mensual: un cron diario de Vercel guarda la foto del ranking de cada aula de los meses que ya terminaron (`cierres_mes`). Desde ahí el ranking y los beneficios de ese mes ya no cambian aunque se corrija una nota; la libreta sí. Si el cron falla, la dirección ve el aviso en su inicio y lo cierra a mano. Los datos de prueba traen cerrados de marzo a octubre.
- Alertas tempranas: se calculan con las notas que ya hay en el mes, sin esperar los hábitos, para actuar antes del cierre: quién pasó a 13 o menos, quién bajó 2 puntos o más, y quién tiene 3 faltas (con asistencia diaria) o menos de 85 % (sin ella). El aviso es dentro del sistema, en los pendientes del tutor; el tutor las marca como atendidas.
- Pendientes: cada rol ve al entrar una lista corta de lo que tiene por hacer, con un enlace para resolver cada cosa; lo urgente va primero.
- Mentoría par: el tutor forma las parejas (el sistema sugiere a cada estudiante con "Mentor asignado" el mentor del Top 5 que mejor va en su curso más bajo, máximo 2 por mentor) y registra cada sesión semanal. Con más de 10 días sin sesión se avisa. El estudiante ve su mentoría; la familia también, sin el nombre del compañero.
