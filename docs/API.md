# API REST

Base en producción: `https://ranking-impulso-api.vercel.app/api`
Base en local: `http://localhost:4000/api`

Todas las respuestas son JSON. Todas las rutas, salvo `POST /auth/login` y `GET /health`, exigen el header:

```
Authorization: Bearer <token>
```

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
| GET | `/estudiantes/:id` | Un estudiante |
| POST | `/estudiantes` | Crea un estudiante |
| PUT | `/estudiantes/:id` | Edita un estudiante |
| DELETE | `/estudiantes/:id` | Elimina un estudiante y sus registros |
| GET | `/registros/:id` | Un registro mensual con sus notas |
| POST | `/registros` | Crea el registro del mes de un estudiante |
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
| 409 | Dato repetido (código de estudiante, registro del mismo mes) |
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

## Registros mensuales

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
  "convEquipo": 3,
  "notas": [
    { "cursoId": 7, "nota": 15 },
    { "cursoId": 8, "nota": 13 }
  ]
}
```

En los datos de prueba, los cursos 7 y 8 son Comunicación y Matemática de secundaria; `GET /cursos?nivel=SECUNDARIA` da la lista completa.

Reglas:

- Porcentajes: enteros de 0 a 100.
- Convivencia: enteros de 1 (en inicio) a 4 (destacado).
- Notas: enteros de 0 a 20, al menos una, sin cursos repetidos, y todos del mismo nivel que el aula.
- Un solo registro por estudiante y mes (si ya existe responde 409).

Responde 201 con el registro y sus notas.

### PUT /registros/:id

Mismo cuerpo sin `estudianteId` ni `periodoId`. Reemplaza los hábitos, la convivencia y todas las notas.

### DELETE /registros/:id

Responde 204.
