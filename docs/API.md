# API REST

Base en producción: `https://ranking-impulso-api.vercel.app/api`
Base en local: `http://localhost:4000/api`

Todas las respuestas son JSON. Todas las rutas, salvo `POST /auth/login` y `GET /health`, exigen el header:

```
Authorization: Bearer <token>
```

Además, cada grupo de rutas exige un rol (si no, responde 403 "Tu rol no tiene acceso a esta sección"):

| Rutas | Roles |
|---|---|
| `/aulas/*`, `/estudiantes/*`, `/registros/*`, `/beneficios/*`, `/metas/*` | Tutor (solo sus aulas) y dirección |
| `/mis-cursos`, `/pruebas/*` | Profesor (solo sus cursos), tutor (ver las pruebas de su aula) y dirección |
| `/mi-avance` | Estudiante (solo sus datos) |

## Resumen

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/auth/login` | Inicia sesión y devuelve el token |
| GET | `/auth/me` | Usuario dueño del token |
| GET | `/health` | Estado de la API y de la base de datos |
| GET | `/aulas` | Aulas del usuario con el resumen del último mes |
| GET | `/aulas/:id` | Datos de un aula |
| GET | `/aulas/:id/estudiantes` | Estudiantes del aula |
| GET | `/aulas/:id/registros?periodo=` | Estudiantes del aula con su registro del mes (o `null`) |
| GET | `/aulas/:id/ranking?periodo=` | Índice, puesto y zona de cada estudiante, Top 5 y Top mejora |
| GET | `/aulas/:id/evolucion` | Por cada mes: evaluados, promedio y cuántos en Zona Impulso |
| GET | `/aulas/:id/notas?periodo=` | Promedio de las pruebas semanales por estudiante y curso |
| GET | `/aulas/:id/beneficios?periodo=` | Beneficios propuestos y decididos, impulsos y sugerencias |
| PUT | `/beneficios/decision` | Aprueba, descarta o devuelve a "propuesto" un beneficio |
| POST | `/metas` | Crea un impulso (meta corta) |
| PUT | `/metas/:id` | Cambia el texto o el estado de un impulso |
| DELETE | `/metas/:id` | Elimina un impulso |
| GET | `/mis-cursos` | Cursos que dicta el usuario, con el avance del mes |
| GET | `/pruebas?aula=&curso=&periodo=` | Pruebas del mes de un curso, con los estudiantes del aula |
| GET | `/pruebas/:id` | Una prueba con la nota de cada estudiante |
| POST | `/pruebas` | Registra una prueba semanal con sus notas |
| PUT | `/pruebas/:id` | Corrige una prueba y sus notas |
| DELETE | `/pruebas/:id` | Elimina una prueba y sus notas |
| GET | `/mi-avance?periodo=` | Portal del estudiante: zona, notas, evolución, impulsos y beneficios |
| GET | `/estudiantes/:id` | Un estudiante |
| POST | `/estudiantes` | Crea un estudiante |
| PUT | `/estudiantes/:id` | Edita un estudiante |
| DELETE | `/estudiantes/:id` | Elimina un estudiante y sus registros |
| GET | `/registros/:id` | Hábitos y convivencia de un estudiante en un mes |
| POST | `/registros` | Crea los hábitos y la convivencia del mes de un estudiante |
| PUT | `/registros/:id` | Corrige un registro |
| DELETE | `/registros/:id` | Elimina un registro |
| GET | `/cursos?nivel=` | Cursos de `PRIMARIA` o `SECUNDARIA` |
| GET | `/periodos` | Meses disponibles, del más reciente al más antiguo |

## Errores

Todos los errores tienen la misma forma:

```json
{ "error": "Mensaje para mostrar al usuario", "detalles": [] }
```

| Código | Cuándo |
|---|---|
| 400 | Datos inválidos. `detalles` trae cada campo con su mensaje |
| 401 | Falta el token, es inválido o venció |
| 403 | El aula no pertenece al tutor |
| 404 | El recurso no existe |
| 409 | Dato repetido (código de estudiante, registro del mismo mes, prueba de la misma semana) |
| 500 | Error interno (queda en los logs con su id de petición) |

Ejemplo de 400:

```json
{
  "error": "Datos inválidos",
  "detalles": [
    { "campo": "nombres", "mensaje": "Mínimo 2 letras" },
    { "campo": "notas.1.nota", "mensaje": "La nota máxima es 20" }
  ]
}
```

Cada respuesta incluye el header `x-request-id`, que permite encontrar esa petición en los logs.

---

## Autenticación

### POST /auth/login

```bash
curl -X POST https://ranking-impulso-api.vercel.app/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"tutor.secundaria@impulso.edu.pe","password":"Impulso2026"}'
```

Respuesta 200:

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "usuario": { "id": 12, "nombre": "Carmen Rojas", "email": "tutor.secundaria@impulso.edu.pe", "rol": "TUTOR" }
}
```

Con correo o contraseña incorrectos responde 401 `{"error":"Correo o contraseña incorrectos"}`, sin decir cuál de los dos falló.

### GET /auth/me

Devuelve el usuario del token. El front la usa al abrir la app para comprobar que la sesión guardada sigue siendo válida.

### GET /health

Público. Lo usa el monitoreo.

```json
{ "estado": "ok", "baseDatos": "ok", "activoDesde": "2026-11-24T04:11:45.248Z", "segundosActivo": 120 }
```

Si la base de datos no responde, devuelve 503 con `"estado": "degradado"`.

---

## Aulas

### GET /aulas

Un tutor recibe solo sus aulas; la directora recibe todas.

```json
{
  "periodo": { "id": 9, "anio": 2026, "mes": 11 },
  "aulas": [
    {
      "id": 11, "nombre": "3.° B", "nivel": "SECUNDARIA", "grado": 3, "tutor": "Carmen Rojas",
      "total_estudiantes": 26, "registrados": 24, "en_impulso": 9, "promedio": 14.17
    }
  ]
}
```

### GET /aulas/:id/ranking?periodo=9

El corazón del sistema. Calcula todo en el momento a partir de los registros del mes y del mes anterior.

```json
{
  "aula": { "id": 11, "nombre": "3.° B", "nivel": "SECUNDARIA", "grado": 3, "tutor_id": 12 },
  "periodo": { "id": 9, "anio": 2026, "mes": 11 },
  "periodoAnterior": { "id": 8, "anio": 2026, "mes": 10 },
  "nivel": "SECUNDARIA",
  "pesos": { "R": 0.4, "M": 0.3, "H": 0.2, "C": 0.1 },
  "ranking": [
    {
      "id": 256, "nombres": "Mateo", "apellidos": "Poma Ccama", "codigo": "E20260256",
      "registroId": 2284, "promedio": 18.75, "promedioAnterior": 18.08, "mejora": 0.67,
      "componentes": { "R": 93.8, "M": 56.7, "H": 99.5, "C": 100 },
      "indice": 84.4, "puesto": 1, "zona": "DESTACADA", "superacion": false
    }
  ],
  "top5": [ "...los 5 de la Zona Destacada..." ],
  "topMejora": [ { "id": 264, "nombres": "Diego", "apellidos": "Castro Pacheco", "mejora": 2.58, "promedio": 17.25, "promedioAnterior": 14.67, "zona": "DESTACADA" } ],
  "resumen": { "DESTACADA": 5, "AVANCE": 10, "IMPULSO": 9, "sinRegistro": 2 },
  "sinRegistro": [ { "id": 266, "nombres": "Zoe", "apellidos": "Inga Quispe", "codigo": "E20260266" } ]
}
```

- `superacion` es `true` si el mes anterior estaba en Zona Impulso y ya salió.
- `sinRegistro` lista a quienes aún no tienen datos ese mes; no entran al ranking.

### GET /aulas/:id/evolucion

```json
[
  { "id": 1, "anio": 2026, "mes": 3, "evaluados": 26, "promedio": 13.65, "en_impulso": 9 },
  { "id": 9, "anio": 2026, "mes": 11, "evaluados": 24, "promedio": 14.17, "en_impulso": 9 }
]
```

### GET /aulas/:id/registros?periodo=9

Lista todos los estudiantes del aula; `registro` es `null` para quienes están pendientes.

---

## Estudiantes

### POST /estudiantes

```json
{ "nombres": "Lucía", "apellidos": "Quispe Ramos", "codigo": "E20260400", "aulaId": 11 }
```

Responde 201 con el estudiante creado. Reglas: nombres y apellidos de 2 a 80 caracteres, código de 3 a 20 y único, y el aula debe ser del tutor.

### PUT /estudiantes/:id

Mismo cuerpo que el POST. Si cambia `aulaId`, la nueva aula también debe ser del tutor.

### DELETE /estudiantes/:id

Responde 204. Borra también sus registros y notas (`ON DELETE CASCADE`).

---

## Pruebas semanales

### POST /pruebas

Solo el profesor asignado al curso en esa aula (o la dirección).

```json
{
  "aulaId": 11,
  "cursoId": 8,
  "periodoId": 9,
  "semana": 4,
  "fecha": "2026-11-27",
  "tema": "Funciones lineales",
  "notas": [
    { "estudianteId": 253, "nota": 14 },
    { "estudianteId": 254, "nota": 11 }
  ]
}
```

Reglas:

- Semana de 1 a 5; una sola prueba por curso, aula y semana (si ya existe responde 409 "Ya hay una prueba registrada para ese curso en esa semana").
- Notas enteras de 0 a 20. Quien no rindió la prueba simplemente no va en la lista.
- Todos los estudiantes deben ser del aula (si no, 400 "Hay estudiantes que no pertenecen al aula").
- La prueba y sus notas se guardan en una transacción.

### GET /pruebas?aula=11&curso=8&periodo=9

```json
{
  "info": { "aula": "3.° B", "curso": "Matemática", "docente": "Julio Ramírez", "puedeEditar": true },
  "totalEstudiantes": 28,
  "estudiantes": [ { "id": 262, "nombres": "Thaís", "apellidos": "Aguilar Coaquira", "codigo": "E20260262" } ],
  "pruebas": [
    { "id": 2570, "semana": 1, "fecha": "2026-11-06", "tema": "Geometría", "conNota": 27, "promedio": 13.8, "desaprobados": 3 }
  ]
}
```

## Beneficios e impulsos

### GET /aulas/:id/beneficios?periodo=9

Calcula las propuestas del mes (y las anuales si es el último mes del año) y las mezcla con lo que el tutor ya decidió. Las reglas están en [BENEFICIOS.md](BENEFICIOS.md).

```json
{
  "cierreDelAnio": true,
  "resumen": { "propuestos": 53, "aprobados": 5, "descartados": 0, "metas": 10 },
  "anual": [ { "id": 259, "nombres": "Isabella", "apellidos": "Apaza Espinoza", "meses": 9, "indiceAnual": 80.7, "promedioAnual": 18.3, "mejoraAnual": 0.18 } ],
  "estudiantes": [
    {
      "id": 253, "nombres": "Thaís", "apellidos": "Zúñiga Herrera", "zona": "IMPULSO", "puesto": 18, "promedio": 12.42,
      "beneficios": [
        { "codigo": "PLAN_APOYO", "nombre": "Plan de apoyo", "tipo": "APOYO", "anual": false,
          "motivo": "Promedio del mes 12,4 (13 o menos).", "estado": "APROBADO", "decididoPor": "Carmen Rojas" },
        { "codigo": "REFORZAMIENTO", "nombre": "Reforzamiento", "tipo": "APOYO", "anual": false,
          "motivo": "Su curso más bajo es Matemática con 11,3.", "estado": "PROPUESTO", "decididoPor": null }
      ],
      "metas": [ { "id": 1334, "descripcion": "Entregar todas las tareas de la semana", "estado": "EN_CURSO" } ],
      "sugerencias": [ "Leer 20 minutos diarios en la hora de lectura" ]
    }
  ]
}
```

### PUT /beneficios/decision

```json
{ "estudianteId": 253, "periodoId": 9, "codigo": "REFORZAMIENTO", "estado": "APROBADO", "motivo": "Su curso más bajo es Matemática con 11,3." }
```

`estado` puede ser `APROBADO`, `DESCARTADO` o `PROPUESTO` (deshace la decisión).

### POST /metas

```json
{ "estudianteId": 253, "periodoId": 9, "descripcion": "Leer 20 minutos diarios en la hora de lectura" }
```

`PUT /metas/:id` recibe `{ "descripcion": "...", "estado": "LOGRADA" }` con estado `EN_CURSO`, `LOGRADA` o `NO_LOGRADA`.

## Portal del estudiante

### GET /mi-avance?periodo=9

Sin `periodo` usa el último mes. En primaria `puesto` e `indice` llegan en `null` y `muestraPuesto` es `false`.

```json
{
  "estudiante": { "nombres": "Fernanda", "apellidos": "Castro Salazar", "codigo": "E20260261" },
  "aula": { "nombre": "3.° B", "nivel": "SECUNDARIA", "tutor": "Carmen Rojas" },
  "muestraPuesto": true,
  "actual": { "zona": "IMPULSO", "promedio": 12.75, "mejora": -1.36, "puesto": 20, "evaluados": 26, "indice": 56.6 },
  "evolucion": [ { "mes": 3, "promedio": 11.35, "zona": "IMPULSO" }, { "mes": 10, "promedio": 14.11, "zona": "AVANCE" } ],
  "notasPorCurso": [
    { "curso": "Comunicación", "priorizado": true, "promedio": 11.3,
      "pruebas": [ { "semana": 1, "fecha": "2026-11-06", "tema": "Ortografía y tildes", "nota": 10 } ] }
  ],
  "metas": [ { "descripcion": "Subir Comunicación a 14 o más en las pruebas semanales de diciembre", "estado": "EN_CURSO", "mes": 11 } ],
  "beneficios": [ { "codigo": "INSIGNIA_SUPERACION", "nombre": "Insignia Superación", "mes": 10 } ],
  "top5": [ { "nombres": "Ángel", "apellido": "Gutiérrez" } ],
  "topMejora": [ { "nombres": "Danna", "apellido": "Castillo", "mejora": 1.39 } ]
}
```

## Hábitos y convivencia del mes

Las notas ya no van aquí: salen de las pruebas semanales.

### POST /registros

```json
{
  "estudianteId": 266,
  "periodoId": 9,
  "asistenciaPct": 95,
  "puntualidadPct": 90,
  "tareasPct": 85,
  "lecturaPct": 70,
  "convParticipacion": 3,
  "convRespeto": 4,
  "convEquipo": 3
}
```

Reglas:

- Porcentajes: enteros de 0 a 100.
- Convivencia: enteros de 1 (en inicio) a 4 (destacado).
- Un solo registro por estudiante y mes (si ya existe responde 409).

Responde 201 con el registro.

### PUT /registros/:id

Mismo cuerpo sin `estudianteId` ni `periodoId`.

### DELETE /registros/:id

Responde 204.
