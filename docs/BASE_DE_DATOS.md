# Base de datos

PostgreSQL. El esquema completo está en [`backend/db/schema.sql`](../backend/db/schema.sql).

## Tablas del núcleo (programadas)

```mermaid
erDiagram
    usuarios ||--o{ aulas : "es tutor de"
    aulas ||--o{ estudiantes : "tiene"
    estudiantes ||--o{ registros_mensuales : "tiene uno por mes"
    periodos ||--o{ registros_mensuales : "agrupa"
    registros_mensuales ||--o{ notas : "contiene"
    cursos ||--o{ notas : "califica"

    usuarios {
        int id PK
        varchar nombre
        varchar email UK
        varchar password_hash "bcrypt"
        enum rol "TUTOR o DIRECTOR"
    }
    aulas {
        int id PK
        varchar nombre "ej. 3.° B"
        enum nivel "PRIMARIA o SECUNDARIA"
        smallint grado "1 a 6"
        int tutor_id FK
    }
    estudiantes {
        int id PK
        varchar nombres
        varchar apellidos
        varchar codigo UK
        int aula_id FK
    }
    cursos {
        int id PK
        varchar nombre
        enum nivel
        boolean priorizado "vale doble"
    }
    periodos {
        int id PK
        smallint anio
        smallint mes "1 a 12"
    }
    registros_mensuales {
        int id PK
        int estudiante_id FK
        int periodo_id FK
        smallint asistencia_pct "0 a 100"
        smallint puntualidad_pct "0 a 100"
        smallint tareas_pct "0 a 100"
        smallint lectura_pct "0 a 100"
        smallint conv_participacion "1 a 4"
        smallint conv_respeto "1 a 4"
        smallint conv_equipo "1 a 4"
    }
    notas {
        int id PK
        int registro_id FK
        int curso_id FK
        smallint nota "0 a 20"
    }
```

## Reglas que cuida la base de datos

| Regla | Cómo |
|---|---|
| Correo de usuario único | `UNIQUE (email)` |
| Código de estudiante único | `UNIQUE (codigo)` |
| Un registro por estudiante y mes | `UNIQUE (estudiante_id, periodo_id)` |
| Un curso una sola vez por registro | `UNIQUE (registro_id, curso_id)` |
| Un curso por nombre y nivel | `UNIQUE (nombre, nivel)` |
| Rangos válidos (notas, %, rúbrica, mes, grado) | `CHECK (... BETWEEN ...)` |
| Al borrar un estudiante se borran sus registros y notas | `ON DELETE CASCADE` |
| Contraseñas nunca en texto plano | Se guarda solo el hash de bcrypt |

Además, la API valida lo mismo con Zod antes de llegar a la base de datos, para devolver mensajes claros. La base de datos es la última barrera.

## Qué no se guarda

El **promedio**, el **índice**, el **puesto** y la **zona** se calculan al pedir el ranking (ver [CALCULO_DEL_INDICE.md](CALCULO_DEL_INDICE.md)). Guardarlos obligaría a recalcularlos cada vez que cambia una nota, con riesgo de que queden desactualizados.

## Tablas futuras (solo documentadas)

Para los módulos que no entran en este alcance:

| Tabla | Para qué |
|---|---|
| `familias` | Padres o apoderados y su relación con estudiantes |
| `planes_apoyo` | Plan de la Zona Impulso: causa, fecha de inicio, estado |
| `metas` | 2 o 3 metas cortas por plan |
| `revisiones` | Revisión cada 2 semanas del plan |
| `mentorias` | Mentor del Top 5 asignado a un compañero |
| `reconocimientos`, `insignias` | Diplomas, insignias Destacado y Superación |
| `alertas` | Avisos tempranos a tutores |
| `notificaciones` | Envíos por correo y WhatsApp |
| `importaciones` | Cargas de Excel del SIAGIE |
| `historial_ranking` | Foto del ranking al cierre de cada mes |
| `auditoria_accesos` | Quién vio o cambió qué (Ley 29733) |

## Datos de prueba

`backend/db/setup.js` borra todo, ejecuta `schema.sql` y genera datos ficticios con una semilla fija (siempre los mismos). Inserta por lotes con `unnest`, así la carga en Neon tarda unos segundos.
