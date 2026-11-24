# Arquitectura

Ranking Impulso sigue una arquitectura **cliente-servidor** de tres capas: una aplicación web (cliente) que consume una API REST (servidor), y la API guarda los datos en PostgreSQL.

## Diagrama general

```mermaid
flowchart LR
    U["Tutor o directora<br/>(navegador o celular)"]
    subgraph Vercel
        F["Front-end<br/>React + Vite<br/>ranking-impulso-web"]
        A["API REST<br/>Express (función serverless)<br/>ranking-impulso-api"]
        L[("Logs de Vercel")]
    end
    N[("PostgreSQL<br/>Neon")]

    U -- HTTPS --> F
    F -- "fetch asíncrono + JWT<br/>(Authorization: Bearer)" --> A
    A -- "SQL (pg)" --> N
    A -- "una línea por petición (pino)" --> L
```

- El **front** es una aplicación de una sola página. No guarda datos propios: todo lo pide a la API.
- La **API** valida los datos, verifica el token, revisa permisos, calcula el índice y responde en JSON.
- La **base de datos** guarda usuarios, aulas, cursos, asignaciones, pruebas semanales y sus notas, hábitos del mes, decisiones de beneficios e impulsos.
- El promedio del mes, el índice, el puesto, la zona y las propuestas de beneficios **no se guardan**: se calculan al pedirlos, así nunca quedan desactualizados. Lo que se guarda es lo que decide una persona (notas, hábitos, aprobaciones, impulsos).

## Flujo de una petición: ver el ranking

```mermaid
sequenceDiagram
    actor T as Tutor
    participant F as Front (React)
    participant A as API (Express)
    participant DB as PostgreSQL

    T->>F: Abre "Ranking" de su aula
    F->>A: GET /api/aulas/11/ranking?periodo=9<br/>Authorization: Bearer <token>
    A->>A: requiereAuth: verifica firma y vencimiento del JWT
    A->>DB: ¿el aula 11 es de este tutor?
    DB-->>A: sí
    A->>DB: estudiantes del aula + registros y notas<br/>del mes y del mes anterior
    DB-->>A: filas
    A->>A: calcularRanking(): promedio, componentes,<br/>índice, puesto, zona, Top 5, Top mejora
    A-->>F: 200 JSON
    F-->>T: Dona de zonas, tabla del ranking, Top 5
```

## Flujo del registro mensual (CRUD)

```mermaid
flowchart TD
    A[Tutor abre Registro del mes] --> B{¿El estudiante<br/>tiene registro?}
    B -- No --> C[Formulario vacío] --> D[POST /api/registros]
    B -- Sí --> E[Formulario con sus datos] --> F{¿Qué hace?}
    F -- Corrige --> G[PUT /api/registros/:id]
    F -- Elimina --> H[DELETE /api/registros/:id]
    D & G --> V{Validación<br/>front y API}
    V -- Error --> W[Muestra el error en el campo]
    V -- OK --> X[Transacción: registro + notas]
    X & H --> Y[El ranking se recalcula en la siguiente consulta]
```

Crear o corregir un registro guarda el registro y sus notas en una **transacción**: si algo falla, no queda nada a medias.

## Estructura del back-end

```
backend/
├── api/index.js              exporta la app para Vercel
├── db/
│   ├── schema.sql            CREATE TABLE de las 7 tablas del núcleo
│   └── setup.js              ejecuta schema.sql y genera los datos de prueba
├── src/
│   ├── index.js              arranque local (app.listen) y cierre ordenado
│   ├── app.js                middlewares (helmet, cors, json, logs) y montaje de rutas
│   ├── config.js             lee y valida las variables de entorno
│   ├── db.js                 pool de conexiones y helper de transacciones
│   ├── logger.js             pino: logs JSON en producción, legibles en local
│   ├── errors.js             convierte errores (Zod, PostgreSQL, HTTP) en JSON claro
│   ├── validacion.js         esquemas Zod de estudiante y registro
│   ├── middleware/auth.js    firma y verificación del JWT, permiso por aula
│   ├── routes/
│   │   ├── auth.js           login y /me
│   │   ├── aulas.js          aulas, notas del aula, hábitos del mes, ranking, evolución
│   │   ├── estudiantes.js    CRUD de estudiantes
│   │   ├── registros.js      CRUD de hábitos y convivencia del mes
│   │   ├── pruebas.js        mis cursos y CRUD de pruebas semanales con sus notas
│   │   ├── beneficios.js     propuestas, decisiones del tutor e impulsos (metas)
│   │   └── estudiante.js     portal del estudiante (/mi-avance)
│   └── services/
│       ├── indice.js         cálculo del índice, ranking y zonas (funciones puras)
│       ├── beneficios.js     reglas de beneficios e impulsos (funciones puras)
│       └── datosAula.js      lee notas y hábitos de un aula y arma los rankings
└── test/                     pruebas del índice y de los beneficios
```

El cálculo vive en `services/indice.js` sin tocar la base de datos. Así se prueba solo con `npm test` y las rutas solo se encargan de leer datos y responder.

## Estructura del front-end

```
frontend/src/
├── main.jsx                  monta la app con el router, la sesión y los avisos
├── App.jsx                   rutas, menú lateral y barra superior
├── api.js                    cliente HTTP: agrega el token y traduce errores
├── auth.jsx                  sesión: login, /me, cierre por vencimiento, ruta privada
├── index.css                 colores (variables), tipografía y estilos base
├── components/
│   ├── ui.jsx                botones, campos, modal, confirmación, avisos, etiqueta de zona
│   ├── Graficos.jsx          dona de zonas y columnas de evolución (SVG y HTML, sin librerías)
│   ├── Iconos.jsx            iconos de línea
│   └── secciones.js          secciones de un aula
└── pages/
    ├── Login.jsx             inicio de sesión con cuentas de prueba
    ├── Inicio.jsx            saludo, indicadores del mes y aulas
    ├── AulaLayout.jsx        cabecera del aula y selector de mes
    ├── Ranking.jsx           dona, evolución, tabla del ranking, Top 5 y Top mejora
    ├── Notas.jsx             tabla de notas del aula (estudiantes por curso)
    ├── Registros.jsx         hábitos del mes con estado por estudiante
    ├── RegistroForm.jsx      formulario de hábitos y convivencia
    ├── Beneficios.jsx        propuestas, aprobar o descartar, impulsos
    ├── Estudiantes.jsx       CRUD de estudiantes con búsqueda
    ├── MisCursos.jsx         cursos del profesor
    ├── PruebasCurso.jsx      pruebas semanales de un curso y su formulario de notas
    └── estudiante/           Mi avance, Mis notas, Beneficios e impulsos
```

## Decisiones técnicas

| Decisión | Por qué |
|---|---|
| SQL escrito a mano en lugar de un ORM | Menos piezas, y cada consulta se puede leer y explicar tal cual |
| Índice calculado al vuelo, no guardado | Siempre coincide con los datos actuales; con ~30 estudiantes por aula tarda milisegundos |
| Cálculo en funciones puras | Se prueba sin base de datos y se reutiliza en cualquier ruta |
| API como función serverless en Vercel | Un solo proveedor para front y API, sin servidor que "se duerma" |
| Gráficos hechos a mano | Pocos datos y dos gráficos; no justifica sumar una librería de 100 KB |
| Validación en front y en API | El front da respuesta inmediata; la API es la que manda y nunca confía en el cliente |
