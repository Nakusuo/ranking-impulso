# Base de datos

PostgreSQL. El esquema completo está en [`backend/db/schema.sql`](../backend/db/schema.sql).

## Tablas programadas

```mermaid
erDiagram
    usuarios ||--o{ aulas : "es tutor de"
    usuarios ||--o| estudiantes : "cuenta del portal"
    usuarios ||--o{ asignaciones : "dicta"
    aulas ||--o{ asignaciones : "tiene"
    cursos ||--o{ asignaciones : "se dicta en"
    aulas ||--o{ estudiantes : "tiene"
    aulas ||--o{ pruebas : "rinde"
    cursos ||--o{ pruebas : "evalúa"
    periodos ||--o{ pruebas : "agrupa"
    pruebas ||--o{ notas_prueba : "tiene"
    estudiantes ||--o{ notas_prueba : "obtiene"
    estudiantes ||--o{ registros_mensuales : "uno por mes"
    periodos ||--o{ registros_mensuales : "agrupa"
    estudiantes ||--o{ decisiones_beneficio : "recibe"
    beneficios ||--o{ decisiones_beneficio : "se decide"
    estudiantes ||--o{ metas : "tiene impulsos"

    usuarios {
        int id PK
        varchar nombre
        varchar email UK
        varchar password_hash "bcrypt"
        enum rol "DIRECTOR, TUTOR, DOCENTE, ESTUDIANTE"
    }
    aulas {
        int id PK
        varchar nombre "ej. 3.° B"
        enum nivel "PRIMARIA o SECUNDARIA"
        smallint grado
        int tutor_id FK
    }
    estudiantes {
        int id PK
        varchar nombres
        varchar apellidos
        varchar codigo UK
        int aula_id FK
        int usuario_id FK "UK, su cuenta"
    }
    cursos {
        int id PK
        varchar nombre
        enum nivel
        boolean priorizado "vale doble"
    }
    asignaciones {
        int docente_id FK
        int aula_id FK
        int curso_id FK "UK aula y curso"
    }
    periodos {
        int id PK
        smallint anio
        smallint mes
    }
    pruebas {
        int id PK
        int aula_id FK
        int curso_id FK
        int periodo_id FK
        smallint semana "1 a 5, UK por curso"
        date fecha
        varchar tema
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
```

| Tabla | Quién la llena |
|---|---|
| `pruebas`, `notas_prueba` | El profesor del curso, cada semana |
| `registros_mensuales` | El tutor, una vez al mes (hábitos y convivencia) |
| `decisiones_beneficio` | El tutor, al aprobar o descartar una propuesta |
| `metas` | El tutor, al asignar impulsos |
| `beneficios` | Catálogo fijo (se carga con `db:setup`) |

## Reglas que cuida la base de datos

| Regla | Cómo |
|---|---|
| Correo de usuario único | `UNIQUE (email)` |
| Código de estudiante único | `UNIQUE (codigo)` |
| Un registro por estudiante y mes | `UNIQUE (estudiante_id, periodo_id)` |
| Una prueba por curso, aula, mes y semana | `UNIQUE (aula_id, curso_id, periodo_id, semana)` |
| Una nota por estudiante en cada prueba | `PRIMARY KEY (prueba_id, estudiante_id)` |
| Un profesor por curso en cada aula | `UNIQUE (aula_id, curso_id)` en `asignaciones` |
| Una decisión por beneficio, estudiante y mes | `UNIQUE (estudiante_id, beneficio_codigo, periodo_id)` |
| Un curso por nombre y nivel | `UNIQUE (nombre, nivel)` |
| Rangos válidos (notas, %, rúbrica, mes, grado) | `CHECK (... BETWEEN ...)` |
| Al borrar un estudiante se borran sus notas, registros, metas y decisiones | `ON DELETE CASCADE` |
| Contraseñas nunca en texto plano | Se guarda solo el hash de bcrypt |

Además, la API valida lo mismo con Zod antes de llegar a la base de datos, para devolver mensajes claros. La base de datos es la última barrera.

## Qué no se guarda

El **promedio del mes** (de las pruebas semanales), el **índice**, el **puesto**, la **zona** y las **propuestas de beneficios** se calculan al pedirlos (ver [CALCULO_DEL_INDICE.md](CALCULO_DEL_INDICE.md)). Guardarlos obligaría a recalcularlos cada vez que cambia una nota, con riesgo de que queden desactualizados.

## Tablas futuras (solo documentadas)

| Tabla | Para qué |
|---|---|
| `familias` | Padres o apoderados y su relación con estudiantes |
| `mentorias`, `sesiones_mentoria` | Mentor del Top 5 asignado a un compañero y sus sesiones semanales |
| `revisiones_plan` | Revisión cada 2 semanas del plan de apoyo |
| `alertas` | Avisos tempranos a tutores |
| `notificaciones` | Envíos por correo y WhatsApp |
| `importaciones` | Cargas de Excel del SIAGIE |
| `historial_ranking` | Foto del ranking al cierre de cada mes |
| `auditoria_accesos` | Quién vio o cambió qué (Ley 29733) |

## Datos de prueba

`backend/db/setup.js` borra todo, ejecuta `schema.sql` y genera datos ficticios con una semilla fija (siempre los mismos): 349 usuarios, 3150 pruebas con unas 78 mil notas, 2917 registros de hábitos, 4970 decisiones de beneficios y 1692 impulsos. Inserta por lotes con `unnest`, así la carga en Neon tarda unos segundos.
