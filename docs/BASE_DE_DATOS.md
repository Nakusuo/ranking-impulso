# Base de datos

PostgreSQL. El esquema completo está en [`backend/db/schema.sql`](../backend/db/schema.sql).

Cada colegio tiene su propia instalación y su propia base de datos: no hay una tabla de colegios, solo una fila en `colegio` con sus datos.

## Tablas programadas

```mermaid
erDiagram
    anios_escolares ||--o{ tramos : "bimestres o trimestres"
    anios_escolares ||--o{ periodos : "meses"
    anios_escolares ||--o{ aulas : "tiene"
    usuarios ||--o{ aulas : "es tutor de"
    usuarios ||--o| estudiantes : "cuenta del portal"
    usuarios ||--o{ asignaciones : "dicta"
    aulas ||--o{ asignaciones : "tiene"
    cursos ||--o{ asignaciones : "se dicta en"
    aulas ||--o{ matriculas : "tiene"
    estudiantes ||--o{ matriculas : "una por año"
    aulas ||--o{ pruebas : "rinde"
    cursos ||--o{ pruebas : "evalúa"
    tipos_evaluacion ||--o{ pruebas : "tipo y peso"
    pruebas ||--o{ correcciones : "pedidos de cambio"
    estudiantes ||--o{ asistencias : "una por día"
    usuarios ||--o{ vinculos_familia : "apoderado de"
    estudiantes ||--o{ vinculos_familia : "tiene apoderados"
    aulas ||--o{ mensajes : "a sus familias"
    mensajes ||--o{ mensajes_leidos : "leído por"
    periodos ||--o{ pruebas : "agrupa"
    pruebas ||--o{ notas_prueba : "tiene"
    estudiantes ||--o{ notas_prueba : "obtiene"
    estudiantes ||--o{ registros_mensuales : "uno por mes"
    periodos ||--o{ registros_mensuales : "agrupa"
    estudiantes ||--o{ decisiones_beneficio : "recibe"
    beneficios ||--o{ decisiones_beneficio : "se decide"
    estudiantes ||--o{ metas : "tiene impulsos"
    pruebas ||--o{ auditoria_notas : "historial de notas"
    usuarios ||--o{ auditoria_notas : "hizo el cambio"
    estudiantes ||--o{ observaciones : "sobre"
    usuarios ||--o{ observaciones : "escribió"
    usuarios ||--o{ solicitudes_clave : "pidió contraseña"
    aulas ||--o{ cierres_mes : "foto del ranking por mes"
    estudiantes ||--o{ alertas_atendidas : "alerta atendida"
    aulas ||--o{ mentorias : "parejas"
    mentorias ||--o{ sesiones_mentoria : "sesiones"

    usuarios {
        int id PK
        varchar nombre
        varchar email UK "puede ser null si tiene DNI"
        varchar password_hash "bcrypt"
        enum rol "DIRECTOR, SUBDIRECTOR, DOCENTE, ESTUDIANTE, APODERADO"
        enum nivel "solo SUBDIRECTOR: PRIMARIA o SECUNDARIA"
        varchar dni UK "para entrar con DNI"
        varchar telefono
        boolean activo
        boolean debe_cambiar_password
    }
    anios_escolares {
        int id PK
        smallint anio UK
        smallint mes_inicio
        smallint mes_fin
        enum tipo_tramo "BIMESTRE o TRIMESTRE"
        enum estado "PREPARACION, ACTIVO, CERRADO"
    }
    tramos {
        int id PK
        int anio_id FK
        smallint numero
        smallint mes_inicio
        smallint mes_fin
        boolean cerrado
    }
    aulas {
        int id PK
        int anio_id FK
        enum nivel "PRIMARIA o SECUNDARIA"
        smallint grado
        varchar seccion
        varchar nombre "calculado, ej. 3.° B"
        int tutor_id FK "un DOCENTE, puede ser null"
    }
    estudiantes {
        int id PK
        varchar nombres
        varchar apellidos
        varchar codigo UK
        varchar dni UK
        enum estado "ACTIVO, RETIRADO, EGRESADO"
        int usuario_id FK "UK, su cuenta"
    }
    matriculas {
        int id PK
        int estudiante_id FK
        int aula_id FK
        int anio_id FK "UK con estudiante"
        enum resultado "PROMOVIDO, REPITE, RETIRADO, EGRESADO"
    }
    cursos {
        int id PK
        varchar nombre
        enum nivel
        boolean priorizado "vale doble"
        boolean activo
    }
    asignaciones {
        int docente_id FK
        int aula_id FK
        int curso_id FK "UK aula y curso"
    }
    periodos {
        int id PK
        int anio_id FK
        smallint anio
        smallint mes
    }
    pruebas {
        int id PK
        int aula_id FK
        int curso_id FK
        int periodo_id FK
        int tipo_id FK
        smallint semana "1 a 5, sale de la fecha"
        date fecha
        varchar tema
    }
    tipos_evaluacion {
        int id PK
        varchar nombre UK
        smallint peso "1 a 100, relativo"
        boolean activo
    }
    correcciones {
        int id PK
        int prueba_id FK
        int estudiante_id FK
        smallint nota_anterior
        smallint nota_nueva "null: quitar la nota"
        varchar motivo
        enum estado "PENDIENTE, APROBADA, RECHAZADA"
        int solicitada_por FK
        int decidida_por FK
    }
    asistencias {
        int estudiante_id PK
        date fecha PK
        int aula_id FK
        enum estado "PRESENTE, TARDE, FALTA, JUSTIFICADA"
        int registrado_por FK
    }
    vinculos_familia {
        int apoderado_id PK
        int estudiante_id PK
        varchar parentesco
    }
    mensajes {
        int id PK
        int aula_id FK
        int estudiante_id FK "null: toda el aula"
        int autor_id FK
        varchar asunto
        text cuerpo
    }
    mensajes_leidos {
        int mensaje_id PK
        int usuario_id PK
        timestamptz leido_en
    }
    notas_prueba {
        int prueba_id PK
        int estudiante_id PK
        smallint nota "0 a 20"
    }
    registros_mensuales {
        int id PK
        int estudiante_id FK
        int periodo_id FK
        smallint asistencia_pct
        smallint puntualidad_pct
        smallint tareas_pct
        smallint lectura_pct
        smallint conv_participacion "1 a 4"
        smallint conv_respeto "1 a 4"
        smallint conv_equipo "1 a 4"
    }
    beneficios {
        varchar codigo PK
        varchar nombre
        enum tipo "RECONOCIMIENTO, OPORTUNIDAD, APOYO"
        boolean anual
    }
    decisiones_beneficio {
        int id PK
        int estudiante_id FK
        varchar beneficio_codigo FK
        int periodo_id FK
        enum estado "APROBADO o DESCARTADO"
        varchar motivo
        int decidido_por FK
    }
    metas {
        int id PK
        int estudiante_id FK
        int periodo_id FK
        varchar descripcion
        enum estado "EN_CURSO, LOGRADA, NO_LOGRADA"
    }
    auditoria_notas {
        bigint id PK
        int prueba_id FK "null si se borró la evaluación"
        int aula_id FK
        int curso_id FK
        int estudiante_id FK
        date fecha_evaluacion
        varchar tema
        smallint nota_anterior "null: no tenía"
        smallint nota_nueva "null: se quitó"
        enum origen "REGISTRO, CORRECCION, ELIMINACION"
        int usuario_id FK
        timestamptz creado_en
    }
    observaciones {
        int id PK
        int estudiante_id FK
        int aula_id FK
        int curso_id FK "null: no es de un curso"
        int autor_id FK
        enum tipo "ACADEMICA, CONDUCTA, POSITIVA"
        varchar texto
        timestamptz leida_en "cuando la leyó el tutor"
    }
    cierres_mes {
        int aula_id PK
        int periodo_id PK
        jsonb resultado "salida de calcularRanking"
        boolean automatico
        timestamptz cerrado_en
    }
    mentorias {
        int id PK
        int aula_id FK
        int mentor_id FK "estudiante del Top 5"
        int mentoreado_id FK
        int curso_id FK
        varchar objetivo
        enum estado "ACTIVA o TERMINADA"
        date inicio
        date fin
    }
    sesiones_mentoria {
        int id PK
        int mentoria_id FK
        date fecha
        varchar tema
        boolean asistio
        enum avance "BIEN, REGULAR, DIFICIL"
    }
    solicitudes_clave {
        int id PK
        int usuario_id FK
        enum estado "PENDIENTE, ATENDIDA, DESCARTADA"
        timestamptz creada_en
    }
    alertas_atendidas {
        int estudiante_id PK
        int periodo_id PK
        enum tipo PK "BAJO_13, BAJA_FUERTE, FALTAS"
        varchar comentario
    }
```

| Tabla | Quién la llena |
|---|---|
| `colegio`, `anios_escolares`, `tramos`, `cursos`, `aulas`, `asignaciones` | La dirección, en Administración |
| `matriculas` | Al crear o importar estudiantes, y en el cambio de año (resultado de cada estudiante) |
| `pruebas`, `notas_prueba` | El profesor del curso: cada evaluación (prueba, tarea, exposición, examen) y sus notas |
| `tipos_evaluacion` | La dirección: los tipos y su peso |
| `asistencias` | El tutor o un profesor del aula, cada día |
| `correcciones` | El profesor las pide; la dirección (o la subdirección del nivel) las aprueba o rechaza |
| `auditoria_notas` | La API, sola, cada vez que una nota se pone, cambia o quita (registro, corrección aprobada o evaluación borrada). Nadie la edita |
| `observaciones` | Un profesor del aula; el tutor las marca como leídas |
| `solicitudes_clave` | Quien olvidó su contraseña (desde el login); la atiende la dirección o el tutor |
| `cierres_mes` | El cron diario de Vercel al terminar cada mes (o la dirección a mano): la foto del ranking de cada aula |
| `alertas_atendidas` | El tutor, al atender una alerta temprana (las alertas se calculan al consultar) |
| `mentorias`, `sesiones_mentoria` | El tutor: forma las parejas y registra cada sesión semanal |
| `vinculos_familia` | La dirección, al registrar o importar apoderados |
| `mensajes` | El tutor o la dirección; `mensajes_leidos` se llena cuando la familia lo abre |
| `registros_mensuales` | El tutor, una vez al mes (hábitos y convivencia) |
| `decisiones_beneficio` | El tutor, al aprobar o descartar una propuesta |
| `metas` | El tutor, al asignar impulsos |
| `beneficios` | Catálogo fijo (se carga con `db:setup`) |

## Reglas que cuida la base de datos

| Regla | Cómo |
|---|---|
| Correo de usuario único | `UNIQUE (email)` |
| Código de estudiante único | `UNIQUE (codigo)` |
| DNI único | `UNIQUE (dni)` |
| Un solo año activo | Índice único parcial `WHERE estado = 'ACTIVO'` |
| Un aula por estudiante en cada año | `UNIQUE (estudiante_id, anio_id)` en `matriculas` |
| Un aula por grado y sección en cada año | `UNIQUE (anio_id, nivel, grado, seccion)` |
| Secundaria solo hasta 5.° | `CHECK (nivel = 'PRIMARIA' OR grado <= 5)` |
| Un registro por estudiante y mes | `UNIQUE (estudiante_id, periodo_id)` |
| Un estado de asistencia por estudiante y día | `PRIMARY KEY (estudiante_id, fecha)` en `asistencias` |
| Un solo pedido de corrección pendiente por nota | Índice único parcial `WHERE estado = 'PENDIENTE'` |
| La subdirección tiene un nivel, y solo ella | `CHECK ((rol = 'SUBDIRECTOR') = (nivel IS NOT NULL))` |
| Un solo pedido de contraseña pendiente por persona | Índice único parcial `WHERE estado = 'PENDIENTE'` en `solicitudes_clave` |
| Un mes se cierra una vez por aula | `PRIMARY KEY (aula_id, periodo_id)` en `cierres_mes` |
| Cada estudiante tiene a lo más un mentor activo | Índice único parcial `WHERE estado = 'ACTIVA'` en `mentorias` |
| Nadie es su propio mentor | `CHECK (mentor_id <> mentoreado_id)` |
| Una sesión de mentoría por día | `UNIQUE (mentoria_id, fecha)` |
| La auditoría solo guarda cambios reales | `CHECK (nota_anterior IS DISTINCT FROM nota_nueva)` |
| El historial de notas sobrevive a una evaluación borrada | `auditoria_notas` guarda aula, curso, tema y fecha; `prueba_id` pasa a null (`ON DELETE SET NULL`) |
| Una nota por estudiante en cada prueba | `PRIMARY KEY (prueba_id, estudiante_id)` |
| Un profesor por curso en cada aula | `UNIQUE (aula_id, curso_id)` en `asignaciones` |
| Una decisión por beneficio, estudiante y mes | `UNIQUE (estudiante_id, beneficio_codigo, periodo_id)` |
| Un curso por nombre y nivel | `UNIQUE (nombre, nivel)` |
| Rangos válidos (notas, %, rúbrica, mes, grado) | `CHECK (... BETWEEN ...)` |
| Al borrar un estudiante se borran sus notas, registros, metas y decisiones | `ON DELETE CASCADE` |
| Contraseñas nunca en texto plano | Se guarda solo el hash de bcrypt |

Además, la API valida lo mismo con Zod antes de llegar a la base de datos, para devolver mensajes claros. La base de datos es la última barrera.

## Años escolares

Cada año tiene sus propias aulas. Al pasar de año no se cambia a nadie de aula: se crean las aulas del año nuevo y una **matrícula** nueva por estudiante. Así el historial (notas, ranking, beneficios) de cada año queda intacto con el aula que tenía ese año.

Un año pasa por tres estados: `PREPARACION` (la dirección lo arma y nadie más lo ve), `ACTIVO` (el que todos usan) y `CERRADO` (solo lectura: la API rechaza cualquier cambio en sus notas, hábitos, beneficios y estudiantes).

## Qué no se guarda

El **promedio del mes** y la **libreta del bimestre** (de las evaluaciones), la **asistencia del mes** (de la asistencia diaria), el **índice**, el **puesto**, la **zona**, las **propuestas de beneficios**, las **alertas tempranas** y los **pendientes** se calculan al pedirlos. La excepción es el ranking de un mes ya cerrado: se guarda una vez en `cierres_mes` y desde ahí ya no cambia (ver [CALCULO_DEL_INDICE.md](CALCULO_DEL_INDICE.md)). Guardarlos obligaría a recalcularlos cada vez que cambia una nota, con riesgo de que queden desactualizados.

## Tablas futuras (solo documentadas)

| Tabla | Para qué |
|---|---|
| `revisiones_plan` | Revisión cada 2 semanas del plan de apoyo |
| `notificaciones` | Envíos por correo y WhatsApp |
| `auditoria_accesos` | Quién vio qué datos (Ley 29733). Los cambios de notas ya se registran en `auditoria_notas` |

## Datos de prueba

`backend/db/setup.js` borra todo, ejecuta `schema.sql` y genera datos ficticios con una semilla fija (siempre los mismos): 349 usuarios del colegio más 326 apoderados y una subdirección de primaria, el año escolar 2026 (marzo a noviembre, en bimestres), 3142 pruebas con unas 78 mil notas, 2917 registros de hábitos, 4970 decisiones de beneficios, 1692 impulsos, 6499 entradas de auditoría (las notas de noviembre) y 3 observaciones en 3.° B. Además: los meses de marzo a octubre ya cerrados (104 fotos del ranking, iguales al cálculo en vivo), tres mentorías en 3.° B (Fernanda con un compañero del Top 5 y al día, otra pareja sin sesión desde el 5 de noviembre y una ya terminada) y dos pedidos de contraseña (un profesor y un apoderado de 3.° B). Para que el avance de notas tenga casos reales, el tutor de 2.° A de primaria no registró Arte ni Educación Física en noviembre y el profesor de Inglés no registró la semana 3 en 4.° A y 5.° A de secundaria (se quitan al final, sin tocar el azar con semilla). Inserta por lotes con `unnest`, así la carga en Neon tarda unos segundos.
