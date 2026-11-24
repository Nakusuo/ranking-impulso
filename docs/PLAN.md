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

| # | Módulo | Qué hace |
|---|---|---|
| M1 | Usuarios y acceso | Login, roles (estudiante, familia, docente, auxiliar, tutor, mentor, psicología, director) |
| M2 | **Registro mensual e Índice Impulso (núcleo)** | Registrar notas, hábitos y convivencia; calcular índice, ranking y zona por aula |
| M3 | Plan de apoyo (Zona Impulso) | Conversación inicial, metas, revisión cada 2 semanas, derivación |
| M4 | Mentoría par | Asignar mentor del Top 5 a un compañero, registrar sesiones |
| M5 | Reconocimientos | Insignias, diplomas, becas y descuentos con el promedio del año |
| M6 | Vista del estudiante y la familia | Avance personal, metas, reporte mensual (primaria sin número de puesto) |
| M7 | Panel del director | % en Zona Impulso por aula, movimiento entre zonas, promedio por curso, comparación en el tiempo |
| M8 | Alertas tempranas | Aviso semanal a tutores: quién bajó de 13 o acumula faltas |
| M9 | Notificaciones | Correo y WhatsApp a familias y tutores |
| M10 | Importación de notas | Carga de Excel del SIAGIE |
| M11 | Cálculo programado | Cierre automático de cada mes (cron) |
| M12 | Seguridad y auditoría | Cifrado, respaldos, registro de accesos (Ley 29733) |

---

## 3. Flujo principal elegido (core)

**"El tutor registra el mes de su aula y el sistema calcula el ranking y las zonas."**

Por qué este y no otro:

- Es el corazón del sistema: sin índice no hay zonas, y sin zonas no hay plan de apoyo, mentores, reconocimientos ni panel. Todos los demás módulos dependen de este.
- Encaja con lo que pide la consigna: tiene CRUD real (estudiantes y registros mensuales), un listado interactivo (ranking) y formularios.
- Se puede demostrar en 15 minutos: entrar, registrar datos y ver cómo cambian el puesto y la zona.

### El flujo paso a paso (lo que se mostrará en la sustentación)

1. El tutor inicia sesión → recibe un token JWT.
2. Ve sus aulas y elige una.
3. Gestiona los estudiantes del aula (agregar, editar, retirar).
4. Elige el mes y llena el registro de cada estudiante: notas por curso, asistencia, puntualidad, tareas, hora de lectura y rúbrica de convivencia.
5. El sistema calcula el **Índice Impulso**, ordena el ranking y asigna la **zona** (Destacada, Avance, Impulso).
6. Ve el **Top 5**, el **Top 5 de mayor mejora** y quiénes están en Zona Impulso.
7. Corrige un dato (PUT) o borra un registro (DELETE) y el ranking se recalcula al instante.

---

## 4. Matriz de alcance (qué se documenta y qué se programa)

| Módulo / funcionalidad | En el informe | En código y despliegue |
|---|---|---|
| Login con JWT (rol tutor) + rutas protegidas en front y back | Documentado técnicamente | **100% programado, integrado y desplegado** |
| CRUD de estudiantes del aula | Documentado técnicamente | **100% programado, integrado y desplegado** |
| CRUD del registro mensual (notas, hábitos, convivencia) | Documentado técnicamente | **100% programado, integrado y desplegado** |
| Cálculo del Índice Impulso, ranking, zonas, Top 5 y Top mejora | Documentado técnicamente | **100% programado, integrado y desplegado** |
| Logs de la API y endpoint de salud | Documentado técnicamente | **Programado y desplegado** |
| Gestión general de usuarios y los otros 7 roles | Descrito a nivel conceptual | No implementado (fuera de alcance) |
| Plan de apoyo, metas y revisiones | Descrito a nivel conceptual | No implementado (fuera de alcance) |
| Mentoría par | Descrito a nivel conceptual | No implementado |
| Reconocimientos, becas y descuentos | Descrito a nivel conceptual | No implementado |
| Vista de estudiante y familia, reporte mensual | Descrito a nivel conceptual | No implementado |
| Panel del director y gráficos | Descrito a nivel conceptual | No implementado |
| Alertas tempranas y notificaciones (correo, WhatsApp) | Descrito a nivel conceptual | No implementado |
| Importación desde SIAGIE | Descrito a nivel conceptual | No implementado |
| Cálculo automático mensual (cron) | Descrito a nivel conceptual | No implementado: en el núcleo el cálculo se hace al pedir el ranking |

---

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

### Tablas del núcleo (se programan)

| Tabla | Campos principales |
|---|---|
| `usuarios` | id, nombre, email, password_hash, rol (`TUTOR`, `DIRECTOR`) |
| `aulas` | id, nombre (ej. "3.° B"), nivel (`PRIMARIA` / `SECUNDARIA`), grado, tutor_id → usuarios |
| `estudiantes` | id, nombres, apellidos, codigo, aula_id → aulas, activo |
| `cursos` | id, nombre, priorizado (sí/no) |
| `periodos` | id, anio, mes (un periodo = un mes) |
| `registros_mensuales` | id, estudiante_id, periodo_id, asistencia_pct, puntualidad_pct, tareas_pct, lectura_pct, conv_participacion, conv_respeto, conv_equipo (1 a 4), único por estudiante + periodo |
| `notas` | id, registro_id → registros_mensuales, curso_id → cursos, nota (0 a 20) |

El índice, el puesto y la zona **no se guardan**: se calculan cada vez que se pide el ranking. Así nunca quedan desactualizados.

### Tablas futuras (solo en el informe)

`familias`, `planes_apoyo`, `metas`, `revisiones`, `mentorias`, `reconocimientos`, `insignias`, `alertas`, `notificaciones`, `importaciones`, `auditoria_accesos`, `historial_ranking` (foto del cierre de cada mes).

---

## 7. Cómo se calcula el índice (versión que se programa)

Todo se lleva a escala de 0 a 100.

| Componente | Cálculo |
|---|---|
| **R** Rendimiento | Promedio de notas del mes, donde los cursos priorizados valen doble. `R = promedio / 20 × 100` |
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

Todas las rutas, salvo `login` y `health`, piden el token JWT. El tutor solo puede tocar sus propias aulas.

| Método | Ruta | Qué hace |
|---|---|---|
| POST | `/api/auth/login` | Recibe email y contraseña, devuelve el token y los datos del usuario |
| GET | `/api/auth/me` | Devuelve el usuario dueño del token (sirve para validar la sesión) |
| GET | `/api/health` | Estado de la API y de la base de datos (para el monitoreo) |
| GET | `/api/aulas` | Aulas del tutor |
| GET | `/api/aulas/:id/estudiantes` | Estudiantes de un aula |
| POST | `/api/estudiantes` | Crear estudiante |
| PUT | `/api/estudiantes/:id` | Editar estudiante |
| DELETE | `/api/estudiantes/:id` | Retirar estudiante |
| GET | `/api/periodos` | Lista de meses |
| GET | `/api/aulas/:id/registros?periodo=` | Registros del mes de un aula |
| POST | `/api/registros` | Crear el registro mensual de un estudiante (con sus notas) |
| PUT | `/api/registros/:id` | Corregir un registro |
| DELETE | `/api/registros/:id` | Borrar un registro |
| GET | `/api/aulas/:id/ranking?periodo=` | Índice, puesto y zona de cada estudiante + Top 5 + Top mejora + resumen de zonas |
| GET | `/api/aulas/:id/evolucion` | Por cada mes: evaluados, promedio del aula y cuántos en Zona Impulso |
| GET | `/api/cursos` | Cursos para armar el formulario |

---

## 9. Pantallas del front-end

| Pantalla | Contenido |
|---|---|
| Login | Dos paneles: captura real del sistema y formulario, con cuentas de prueba |
| Inicio | Saludo, botón para completar el registro del mes, 4 indicadores y una tarjeta por aula |
| Ranking | Dona de zonas, columnas de Zona Impulso por mes, tabla con índice, puesto y zona, Top 5 y Top mejora |
| Registro del mes | Avance del registro, filtro de pendientes y formulario por estudiante |
| Estudiantes | Tabla con búsqueda, agregar, editar y eliminar |

Navegación con menú lateral (desplegable en celular). Front protegido: sin token válido redirige al login; si el token vence, cierra la sesión sola. Solo modo claro.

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
| Equipo | 3 integrantes (nombres pendientes) |
| Fechas | Semana 17 = esta semana, Semana 18 = la siguiente |
| Stack | React + Vite + Tailwind / Express / PostgreSQL con `pg` (sección 5) |
| Regla de zonas | Promedio ≤ 13 siempre es Zona Impulso; el Top 5 se elige entre los demás. Se puede ajustar luego |
| Fórmula de mejora | +1 punto de promedio = +10 en M (sección 7). Se puede ajustar luego |
| Datos de la demo | 13 aulas (7 de primaria, 6 de secundaria), 332 estudiantes ficticios, marzo a noviembre de 2026; 2 pendientes por aula en noviembre |
| Despliegue | Front y API en Vercel (dos proyectos), base de datos en Neon |
| Interfaz | Solo modo claro |

Pendiente: nombres de los integrantes y sus cuentas de GitHub.
