# API REST

Base en producción: `https://ranking-impulso-api.vercel.app/api`
Base en local: `http://localhost:4000/api`

Todas las respuestas son JSON. Todas las rutas, salvo `POST /auth/login`, `GET /health` y `GET /colegio`, exigen el header:

```
Authorization: Bearer <token>
```

Además, cada grupo de rutas exige un rol (si no, responde 403 "Tu rol no tiene acceso a esta sección"):

| Rutas | Roles |
|---|---|
| `/aulas/*`, `/estudiantes/*`, `/registros/*`, `/beneficios/*`, `/metas/*` | Docente que es tutor (solo su aula), dirección y subdirección (solo las aulas de su nivel) |
| `/mis-cursos`, `/pruebas/*`, `/registro-notas`, `/tipos-evaluacion`, `/correcciones` | Docente (solo sus cursos; si es tutor, ve las notas de su aula), dirección y subdirección (ve sin editar las de su nivel) |
| `/reforzamiento`, `/observaciones/*` | Docente (sus cursos y las aulas donde enseña) |
| `/mentorias/*`, `/sesiones-mentoria/*` | Tutor del aula, dirección y subdirección del nivel |
| `/solicitudes-clave/*` | Dirección (todas), subdirección (estudiantes y familias de su nivel) y tutor (de su aula) |
| `/pendientes` | Todos (cada rol ve los suyos) |

Si la persona entró con una **contraseña temporal**, todas las rutas (salvo `/auth/*`) responden 403 con `detalles.codigo = "CAMBIAR_PASSWORD"` hasta que la cambie con `POST /auth/cambiar-password`.
| `/asistencia/*` | Tutor o profesor que dicta en el aula, dirección y subdirección de ese nivel |
| `/direccion/*` | Dirección (todo el colegio) y subdirección (solo su nivel) |
| `/admin/*` | Dirección. `/admin/correcciones` también la subdirección, solo las de su nivel |
| `/mi-avance`, `/mi-libreta` | Estudiante (solo sus datos) |
| `/familia/*` | Apoderado (solo sus hijos, sin nombres de otros estudiantes) |

Todo lo que se consulta es del **año escolar activo**, salvo que se pida otro con `?anio=ID`. Los datos de un año cerrado se pueden leer pero no cambiar: cualquier cambio responde 409 "El año escolar está cerrado".

## Resumen

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/auth/login` | Inicia sesión y devuelve el token |
| GET | `/auth/me` | Usuario dueño del token |
| GET | `/health` | Estado de la API y de la base de datos |
| GET | `/colegio` | Nombre del colegio (público, para el login) |
| GET | `/aulas?anio=` | Aulas del usuario con el resumen del mes en curso |
| GET | `/aulas/:id` | Datos de un aula |
| GET | `/aulas/:id/estudiantes` | Estudiantes del aula |
| GET | `/aulas/:id/registros?periodo=` | Estudiantes del aula con su registro del mes (o `null`) |
| GET | `/aulas/:id/ranking?periodo=` | Índice, puesto y zona de cada estudiante, Top 5 y Top mejora |
| GET | `/aulas/:id/evolucion` | Por cada mes: evaluados, promedio y cuántos en Zona Impulso |
| GET | `/aulas/:id/notas?periodo=` | Promedio del mes por estudiante y curso (tipos de evaluación combinados por peso) |
| GET | `/aulas/:id/libreta?tramo=` | Libreta del bimestre: promedio y letra (AD, A, B, C) de cada curso, y asistencia |
| GET | `/aulas/:id/beneficios?periodo=` | Beneficios propuestos y decididos, impulsos y sugerencias |
| PUT | `/beneficios/decision` | Aprueba, descarta o devuelve a "propuesto" un beneficio |
| POST | `/metas` | Crea un impulso (meta corta) |
| PUT | `/metas/:id` | Cambia el texto o el estado de un impulso |
| DELETE | `/metas/:id` | Elimina un impulso |
| GET | `/mis-cursos` | Cursos que dicta el usuario, con el avance del mes |
| GET | `/tipos-evaluacion` | Tipos de evaluación activos con su peso |
| GET | `/registro-notas?aula=&curso=&tramo=` | Registro tipo hoja de cálculo de un curso en un bimestre (también `?mes=`) |
| GET | `/pruebas/:id` | Una evaluación con la nota de cada estudiante |
| POST | `/pruebas` | Registra una evaluación (columna del registro), con o sin notas |
| PUT | `/pruebas/:id` | Corrige tipo, fecha y tema de una evaluación |
| PATCH | `/pruebas/:id/notas` | Guarda una o varias celdas (nota `null` = quitarla) |
| DELETE | `/pruebas/:id` | Elimina una evaluación y sus notas |
| POST | `/correcciones` | Pide cambiar una nota de un bimestre cerrado |
| GET | `/asistencia/aulas` | Aulas donde el usuario puede pasar asistencia |
| GET | `/asistencia?aula=&fecha=` | Estado de cada estudiante ese día |
| PUT | `/asistencia` | Guarda la asistencia del día |
| GET | `/mi-libreta?tramo=` | Libreta del estudiante |
| GET | `/familia/hijos` | Hijos del apoderado con su aula y mensajes sin leer |
| GET | `/familia/hijos/:id/avance?periodo=` | Avance del hijo, su asistencia y consejos para casa |
| GET | `/familia/hijos/:id/libreta?tramo=` | Libreta del hijo |
| GET | `/familia/mensajes` | Mensajes del colegio para la familia |
| POST | `/familia/mensajes/:id/leido` | Marca un mensaje como leído |
| GET | `/aulas/:id/familias` | Estudiantes del aula con sus apoderados (tutor) |
| GET, POST | `/aulas/:id/mensajes` | Mensajes del tutor a una familia o a toda el aula |
| GET | `/mi-avance?periodo=` | Portal del estudiante: zona, notas, evolución, impulsos y beneficios |
| GET | `/estudiantes/:id` | Un estudiante |
| POST | `/estudiantes` | Crea un estudiante con su cuenta (devuelve la contraseña temporal) |
| POST | `/estudiantes/importar` | Crea varios estudiantes de un aula a la vez (desde Excel) |
| POST | `/estudiantes/:id/restablecer-acceso` | Nueva contraseña temporal para su cuenta |
| PUT | `/estudiantes/:id` | Edita un estudiante |
| DELETE | `/estudiantes/:id` | Elimina un estudiante y sus registros |
| GET | `/registros/:id` | Hábitos y convivencia de un estudiante en un mes |
| POST | `/registros` | Crea los hábitos y la convivencia del mes de un estudiante |
| PUT | `/registros/:id` | Corrige un registro |
| DELETE | `/registros/:id` | Elimina un registro |
| GET | `/cursos?nivel=` | Cursos de `PRIMARIA` o `SECUNDARIA` |
| GET | `/periodos?anio=` o `?aula=` | Meses del año que ya empezaron, del más reciente al más antiguo |
| GET, PUT | `/admin/colegio` | Datos del colegio |
| GET, POST | `/admin/anios` | Años escolares; crear uno (puede copiar aulas y profesores de otro) |
| PUT, DELETE | `/admin/anios/:id` | Meses y bimestres o trimestres; borrar un año en preparación |
| GET, PUT | `/admin/anios/:id/promocion` | Resultado de cada estudiante y su aula del año nuevo |
| POST | `/admin/anios/:id/activar` | Cierra el año actual y empieza el nuevo |
| GET, POST, PUT, DELETE | `/admin/cursos` | Cursos por nivel, priorizados y activos |
| GET, POST, PUT, DELETE | `/admin/aulas` | Aulas de un año con su tutor |
| GET, PUT | `/admin/aulas/:id/asignaciones` | Profesor de cada curso en el aula |
| GET, POST, PUT | `/admin/personal` | Cuentas de dirección y docentes |
| POST | `/admin/personal/:id/restablecer` | Nueva contraseña temporal |
| GET, POST, PUT, DELETE | `/admin/tipos-evaluacion` | Tipos de evaluación y su peso |
| POST | `/admin/anios/:id/tramos/:numero/cerrar` o `/reabrir` | Cierra o reabre un bimestre |
| GET, PUT | `/admin/correcciones` | Pedidos de corrección: listar y aprobar o rechazar |
| GET, POST, PUT | `/admin/apoderados` | Apoderados: buscar, crear (con sus hijos) y editar |
| POST, DELETE | `/admin/apoderados/:id/vinculos` | Vincular o desvincular un hijo |
| POST | `/admin/apoderados/:id/restablecer` | Nueva contraseña temporal |
| POST | `/admin/apoderados/importar` | Apoderados y vínculos desde Excel |
| GET | `/admin/estudiantes?q=` | Buscar estudiantes del año activo para vincularlos |
| GET | `/direccion/panel?periodo=&nivel=` | Panel del colegio: totales, zonas, evolución y comparación por aula, grado y curso |
| GET | `/direccion/avance-notas?nivel=` | Por profesor, qué cursos tienen las notas atrasadas o incompletas |
| GET | `/direccion/auditoria?aula=&curso=&usuario=&q=&origen=&antes=` | Quién cambió qué nota, de lo más reciente a lo más antiguo (50 por página) |
| GET | `/direccion/auditoria/opciones` | Aulas, cursos y personas para los filtros de la auditoría |
| GET | `/mis-cursos/:aulaId/:cursoId/aula?periodo=` | El curso en un aula: estudiantes con promedio, cambio, asistencia y reforzamiento |
| GET | `/mis-cursos/:aulaId/:cursoId/estudiantes/:id` | Ficha del estudiante en el curso: promedio mes a mes, notas del año y observaciones |
| GET | `/reforzamiento` | Quién necesita reforzamiento en los cursos del docente |
| POST | `/observaciones` | Observación de un profesor sobre un estudiante, para el tutor |
| DELETE | `/observaciones/:id` | Borra una observación (solo quien la escribió) |
| PUT | `/observaciones/:id/leida` | El tutor la marca como leída o sin leer |
| GET | `/aulas/:id/observaciones?estado=SIN_LEER` | Observaciones de los profesores sobre los estudiantes del aula |
| POST | `/auth/cambiar-password` | La persona elige su contraseña (obligatorio si era temporal) |
| POST | `/auth/recuperar` | Pedido de contraseña nueva (público; misma respuesta exista o no la cuenta) |
| GET | `/solicitudes-clave` | Pedidos de contraseña que el usuario puede atender |
| POST | `/solicitudes-clave/:id/atender` o `/descartar` | Crea una contraseña temporal (se muestra una vez) o descarta el pedido |
| GET | `/pendientes` | Lo que el usuario tiene por hacer, según su rol |
| GET, PUT | `/aulas/:id/alertas?periodo=` | Alertas tempranas del mes; marcarlas como atendidas |
| GET, POST | `/aulas/:id/mentorias` | Mentorías del aula con su seguimiento y parejas sugeridas; formar una pareja |
| PUT | `/mentorias/:id` | Terminar (o reactivar) una mentoría |
| GET, POST | `/mentorias/:id/sesiones` | Sesiones de una mentoría; registrar una |
| DELETE | `/sesiones-mentoria/:id` | Borra una sesión |
| POST | `/direccion/cierre-mensual` | La dirección cierra a mano los meses terminados que falten |
| GET | `/cron/cierre-mensual` | Cierre mensual automático (lo llama el cron de Vercel con `CRON_SECRET`) |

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

Se entra con el correo o con el DNI (los apoderados suelen entrar con su DNI): el campo `email` acepta cualquiera de los dos.

```bash
curl -X POST https://ranking-impulso-api.vercel.app/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"tutor.secundaria@impulso.edu.pe","password":"Impulso2026"}'
```

Respuesta 200:

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "usuario": {
    "id": 12, "nombre": "Carmen Rojas", "email": "tutor.secundaria@impulso.edu.pe", "rol": "DOCENTE",
    "debeCambiarPassword": false, "esTutor": true, "dictaCursos": false
  }
}
```

`esTutor` y `dictaCursos` se calculan con el año activo; el front arma el menú con ellos.

Con correo o contraseña incorrectos responde 401 `{"error":"Correo o contraseña incorrectos"}`, sin decir cuál de los dos falló. Una cuenta desactivada responde 403.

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

Un tutor recibe solo sus aulas; la directora recibe todas. Sin `?anio=`, las del año activo.

```json
{
  "anio": { "id": 1, "anio": 2026, "mesInicio": 3, "mesFin": 11, "tipoTramo": "BIMESTRE", "estado": "ACTIVO" },
  "periodo": { "id": 9, "anio": 2026, "mes": 11, "anioId": 1 },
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
{ "nombres": "Lucía", "apellidos": "Quispe Ramos", "codigo": "E20260400", "dni": "71234567", "aulaId": 11 }
```

Responde 201 con el estudiante, su correo del portal y una contraseña temporal que solo se devuelve esta vez:

```json
{ "id": 328, "nombres": "Lucía", "apellidos": "Quispe Ramos", "codigo": "E20260400",
  "email": "e20260400@alumnos.impulso.edu.pe", "password": "kmtr-4829" }
```

Reglas: nombres y apellidos de 2 a 80 caracteres, código de 3 a 20 y único, DNI opcional y único, y el aula debe ser del tutor. Lo matricula en el aula para el año de esa aula.

### POST /estudiantes/importar

```json
{ "aulaId": 11, "estudiantes": [ { "codigo": "E20270001", "apellidos": "Rojas Paz", "nombres": "Ana", "dni": "" } ] }
```

Es todo o nada: si alguna fila tiene un problema (código o DNI repetido en el archivo o ya registrado), responde 400 con la lista por fila y no crea a nadie:

```json
{ "error": "Hay filas con problemas: corrígelas y vuelve a importar",
  "detalles": [ { "fila": 3, "mensaje": "Ya existe un estudiante con el código E20260001" } ] }
```

Si todo está bien, responde 201 con `{ creados, estudiantes }`, cada uno con su contraseña temporal. Máximo 80 por aula.

### PUT /estudiantes/:id

Mismo cuerpo que el POST. Si cambia `aulaId`, la nueva aula debe ser del tutor y del mismo año escolar.

### DELETE /estudiantes/:id

Responde 204. Borra también sus registros y notas (`ON DELETE CASCADE`).

---

## Evaluaciones y registro de notas

Cada evaluación tiene un **tipo** (prueba semanal, tarea, exposición, examen bimestral) con un **peso** que configura la dirección. El promedio de un curso primero promedia las notas de cada tipo y luego combina los tipos según su peso: así cuatro pruebas no pesan más que un examen solo por ser más.

### GET /registro-notas?aula=11&curso=8&tramo=4

Estudiantes en filas y evaluaciones del bimestre en columnas. Cada estudiante trae sus notas (`{ pruebaId: nota }`), el promedio del bimestre y su letra.

```json
{
  "info": { "aula": "3.° B", "curso": "Matemática", "docente": "Julio Ramírez", "puedeEditar": true },
  "tramo": { "numero": 4, "mesInicio": 10, "mesFin": 11, "cerrado": false, "tipo": "BIMESTRE" },
  "tipos": [ { "id": 1, "nombre": "Prueba semanal", "peso": 40, "activo": true } ],
  "evaluaciones": [ { "id": 3151, "tipoId": 4, "fecha": "2026-11-26", "tema": "Examen del cuarto bimestre", "periodoId": 9 } ],
  "correcciones": [],
  "estudiantes": [ { "id": 262, "nombres": "Thaís", "notas": { "3151": 18 }, "promedio": 16.15, "literal": "A" } ]
}
```

### POST /pruebas

```json
{ "aulaId": 11, "cursoId": 8, "tipoId": 4, "fecha": "2026-11-26", "tema": "Examen del cuarto bimestre" }
```

El mes y la semana salen de la fecha, que debe estar dentro del año escolar. Las notas son opcionales (`"notas": [{ "estudianteId": 261, "nota": 15 }]`).

### PATCH /pruebas/:id/notas

```json
{ "notas": [ { "estudianteId": 262, "nota": 18 }, { "estudianteId": 261, "nota": null } ] }
```

Lo usa el registro tipo Excel para guardar cada celda al salir de ella.

### Bimestres cerrados y correcciones

Si el bimestre de la evaluación está cerrado, crear, editar o borrar responde 409: "El bimestre 1 está cerrado: para cambiar una nota, pide una corrección a la dirección". El profesor pide la corrección:

```json
POST /correcciones
{ "pruebaId": 2315, "estudianteId": 261, "notaNueva": 15, "motivo": "Se sumó mal la pregunta 4 del examen" }
```

La dirección la ve en `GET /admin/correcciones` y responde con `PUT /admin/correcciones/:id` y `{ "estado": "APROBADA" }` (la nota cambia en ese momento) o `"RECHAZADA"`. Solo puede haber un pedido pendiente por nota.

---

## Asistencia diaria

### PUT /asistencia

```json
{ "aulaId": 11, "fecha": "2026-11-27", "registros": [ { "estudianteId": 261, "estado": "PRESENTE" }, { "estudianteId": 262, "estado": "TARDE" } ] }
```

Estados: `PRESENTE`, `TARDE`, `FALTA` y `JUSTIFICADA`. No se aceptan días futuros ni días de un bimestre cerrado. Cuando un estudiante tiene al menos 5 días registrados en el mes, su asistencia y su puntualidad del mes se calculan con estos datos (la falta justificada cuenta como asistencia; la tardanza baja la puntualidad).

---

## Libreta

### GET /aulas/:id/libreta?tramo=4

```json
{
  "tramo": { "numero": 4, "cerrado": false },
  "cursos": [ { "id": 8, "nombre": "Matemática", "priorizado": true, "docente": "Julio Ramírez" } ],
  "estudiantes": [
    { "id": 261, "nombres": "Fernanda", "codigo": "E20260261", "dni": "71009657",
      "cursos": { "8": { "promedio": 12.58, "nota": 13, "literal": "B" } },
      "asistencia": { "dias": 20, "faltas": 1, "tardes": 2, "asistenciaPct": 95, "puntualidadPct": 89 } }
  ]
}
```

La nota se redondea al entero (,5 sube) y se convierte a la escala del Currículo Nacional: AD de 18 a 20, A de 14 a 17, B de 11 a 13 y C de 0 a 10. El front la exporta a Excel con una hoja de letras y otra de promedios para pasarla al SIAGIE.

---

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
      "pruebas": [ { "tipo": "Prueba semanal", "semana": 1, "fecha": "2026-11-06", "tema": "Ortografía y tildes", "nota": 10 } ] }
  ],
  "metas": [ { "descripcion": "Subir Comunicación a 14 o más en las pruebas semanales de diciembre", "estado": "EN_CURSO", "mes": 11 } ],
  "beneficios": [ { "codigo": "INSIGNIA_SUPERACION", "nombre": "Insignia Superación", "mes": 10 } ],
  "top5": [ { "nombres": "Ángel", "apellido": "Gutiérrez" } ],
  "topMejora": [ { "nombres": "Danna", "apellido": "Castillo", "mejora": 1.39 } ]
}
```

## Hábitos y convivencia del mes

Las notas ya no van aquí: salen de las evaluaciones de cada curso. Si el mes tiene asistencia diaria suficiente, la asistencia y la puntualidad también se calculan solas.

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

---

## Dirección y subdirección

La subdirección (`SUBDIRECTOR`) siempre ve solo su nivel, aunque pida otro en `?nivel=`. La dirección ve todo el colegio o el nivel que pida.

### GET /direccion/panel?periodo=9

Sin `?periodo`, el mes en curso del año activo. Solo cuentan los estudiantes con notas y hábitos del mes.

```json
{
  "periodo": { "id": 9, "anio": 2026, "mes": 11 },
  "nivel": null,
  "nivelFijo": false,
  "resumen": { "aulas": 13, "estudiantes": 327, "evaluados": 301, "promedio": 14.55,
               "zonas": { "DESTACADA": 65, "AVANCE": 153, "IMPULSO": 83 }, "asistenciaPct": 90 },
  "evolucion": [{ "id": 9, "mes": 11, "evaluados": 301, "promedio": 14.55, "en_impulso": 83 }],
  "aulas": [{ "id": 1, "nombre": "1.° A", "nivel": "PRIMARIA", "evaluados": 20, "promedio": 14.85,
              "mejora": 0.35, "zonas": { "DESTACADA": 5, "AVANCE": 13, "IMPULSO": 2 }, "asistenciaPct": 90 }],
  "grados": [{ "nivel": "PRIMARIA", "grado": 5, "secciones": ["A", "B"], "promedio": 14.43 }],
  "cursos": [{ "id": 1, "nombre": "Comunicación", "promedio": 14.6, "enInicio": 9,
               "aulas": [{ "aula": "1.° A", "docente": "Gladys Paredes", "promedio": 14.89 }] }]
}
```

### GET /direccion/avance-notas

Un curso está **atrasado** si pasan más de 10 días sin una evaluación nueva, e **incompleto** si una evaluación del mes deja sin nota a más de la décima parte del aula (`services/seguimiento.js`). Los profesores con más pendientes salen primero.

```json
{ "hoy": "2026-11-29", "docentes": [{ "nombre": "Paul Medina", "pendientes": 2, "peor": "ATRASADO",
  "cursos": [{ "aula": "4.° A", "curso": "Inglés", "estado": "ATRASADO", "diasSinEvaluar": 16,
               "ultimaFecha": "2026-11-13", "evaluacionesMes": 2, "incompletas": 0 }] }] }
```

### GET /direccion/auditoria?aula=11&curso=8

`origen` es `REGISTRO` (el profesor la puso o cambió), `CORRECCION` (corrección aprobada por la dirección) o `ELIMINACION` (se borró la evaluación). Para la página siguiente se envía `antes=<siguiente>`.

```json
{ "cambios": [{ "id": 6502, "creadoEn": "2026-11-29T23:29:03Z", "origen": "CORRECCION",
                "notaAnterior": 11, "notaNueva": 17, "tema": "Funciones", "aula": "3.° B", "curso": "Matemática",
                "estudiante": "Fernanda Castro Salazar", "usuario": "Ana Torres" }],
  "siguiente": 6452 }
```

## Vista del docente

### GET /mis-cursos/11/8/aula?periodo=9

El profesor del curso, el tutor del aula, la dirección y la subdirección del nivel. `refuerzo.nivel` es `ALTO` (promedio en inicio, C), `MEDIO` (13 o menos, o bajó 2 puntos o más) o `null`.

```json
{ "info": { "aula": "3.° B", "curso": "Matemática", "esDocente": true },
  "evaluaciones": [{ "id": 2570, "fecha": "2026-11-06", "tema": "Geometría", "tipo": "Prueba semanal" }],
  "distribucion": { "AD": 3, "A": 10, "B": 12, "C": 3 },
  "estudiantes": [{ "id": 261, "nombres": "Fernanda", "promedio": 12.33, "promedioAnterior": 14.5, "literal": "B",
                    "notas": [11, 15, 11], "asistenciaPct": 74, "observaciones": 1,
                    "refuerzo": { "nivel": "MEDIO", "motivos": ["Promedio de 13 o menos", "Bajó 2,2 puntos"] } }] }
```

### POST /observaciones

```json
{ "estudianteId": 261, "aulaId": 11, "cursoId": 8, "tipo": "ACADEMICA",
  "texto": "Le cuesta plantear las ecuaciones a partir del problema escrito." }
```

`tipo`: `ACADEMICA`, `CONDUCTA` o `POSITIVA` (logro). La escribe un profesor que dicta en el aula (solo de sus cursos), el tutor o la dirección. Responde 201 `{ "id": 4 }`. La familia no ve las observaciones.

## Automatizaciones (Parte 5)

### POST /auth/recuperar

```json
{ "usuario": "docente.ept@impulso.edu.pe" }
```

Siempre responde 202 con el mismo mensaje, para no revelar qué cuentas existen. Si la cuenta existe y está activa, queda un pedido (uno por persona) que atiende la dirección, la subdirección o el tutor (estudiantes y familias de su aula). Al atenderlo, `POST /solicitudes-clave/:id/atender` devuelve `{ "nombre", "email", "password" }` y la cuenta queda con `debe_cambiar_password`.

### POST /auth/cambiar-password

```json
{ "actual": "ivrz-5343", "nueva": "Cometa verde 77" }
```

La nueva debe tener 8 caracteres o más, letras y números, ser distinta de la actual y no contener el nombre, el correo ni el DNI (`services/automatizacion.js`). Un error responde 400 con el campo: `{ "error": "Es demasiado fácil de adivinar", "detalles": [{ "campo": "nueva", ... }] }`.

### GET /pendientes

```json
{ "pendientes": [
  { "clave": "alertas-11", "urgente": true, "texto": "10 alertas tempranas por atender", "enlace": "/aulas/11/alertas?periodo=9" },
  { "clave": "habitos-11", "texto": "Hábitos de 2 estudiantes por registrar", "enlace": "/aulas/11/registro?periodo=9" }
] }
```

Dirección: correcciones por decidir, pedidos de contraseña, cursos con notas atrasadas y meses sin cerrar (`accion: "CERRAR_MESES"`). Tutor: asistencia de hoy, alertas, hábitos, beneficios por revisar, observaciones, mentorías sin sesión y pedidos de contraseña de su aula. Docente: cursos atrasados y estudiantes en inicio (C). Estudiante: impulsos en curso. Familia: mensajes sin leer e impulsos de sus hijos.

### GET /aulas/11/alertas

```json
{ "periodo": { "id": 9, "mes": 11 }, "alertas": [
  { "estudianteId": 261, "estudiante": "Fernanda Castro Salazar", "tipo": "BAJO_13",
    "texto": "Bajó de 14,1 a 12,8: entra a la Zona Impulso", "atendida": null }
] }
```

`tipo`: `BAJO_13` (pasó de más de 13 a 13 o menos), `BAJA_FUERTE` (bajó 2 puntos o más), `FALTAS` (3 faltas en el mes con asistencia diaria, o menos de 85 % sin ella). Se calculan con las notas que ya hay en el mes. `PUT` con `{ estudianteId, periodoId, tipo, atendida: true, comentario }` la marca como atendida.

### GET /aulas/11/mentorias

Cada mentoría trae `seguimiento`: `AL_DIA`, `ATRASADA` (más de 10 días sin sesión) o `SIN_SESIONES`. Las `sugerencias` salen de los beneficios aprobados este mes o el anterior ("Rol de mentor par" y "Mentor asignado"): a cada estudiante le toca el mentor que mejor nota tiene en su curso más bajo, máximo 2 por mentor.

### Ranking de un mes cerrado

`GET /aulas/:id/ranking` de un mes ya cerrado devuelve la foto guardada al cerrarlo y `cierre: { cerradoEn, automatico }`. Si después se corrige una nota, la libreta cambia pero ese ranking no.

## Administración del colegio

Solo dirección. Pantallas: Colegio y año, Cursos, Aulas y profesores, Personal y Cambio de año.

### POST /admin/anios

```json
{ "anio": 2027, "mesInicio": 3, "mesFin": 12, "tipoTramo": "TRIMESTRE", "copiarDeAnioId": 1 }
```

Crea el año en `PREPARACION` (si no hay ninguno activo, queda `ACTIVO`), sus meses y sus trimestres repartidos parejo. Con `copiarDeAnioId` copia las aulas, sus tutores y los profesores de cada curso (solo cuentas y cursos activos). Solo puede haber un año en preparación.

### PUT /admin/anios/:id

```json
{ "mesInicio": 3, "mesFin": 11, "tipoTramo": "BIMESTRE",
  "tramos": [ { "numero": 1, "mesInicio": 3, "mesFin": 5 }, { "numero": 2, "mesInicio": 6, "mesFin": 7 },
              { "numero": 3, "mesInicio": 8, "mesFin": 9 }, { "numero": 4, "mesInicio": 10, "mesFin": 11 } ] }
```

Los tramos deben cubrir todo el año sin huecos ni cruces. Los meses solo se cambian mientras el año está en preparación.

### GET /admin/anios/:id/promocion

Para el año en preparación: cada estudiante del año activo con el resultado y el aula propuestos. Por defecto pasa al grado siguiente en la misma sección (6.° de primaria va a 1.° de secundaria) y 5.° de secundaria egresa.

```json
{ "id": 261, "nombres": "Fernanda", "apellidos": "Castro Salazar",
  "aulaActual": { "id": 11, "nombre": "3.° B", "nivel": "SECUNDARIA", "grado": 3 },
  "resultado": "PROMOVIDO", "aulaDestinoId": 25, "guardado": false }
```

### PUT /admin/anios/:id/promocion

```json
{ "decisiones": [ { "estudianteId": 261, "resultado": "REPITE", "aulaDestinoId": 24 } ] }
```

Guarda el resultado en la matrícula del año actual y crea la del año nuevo. Quien se retira queda con la cuenta desactivada; quien egresa conserva el acceso a su historial.

### POST /admin/anios/:id/activar

Cierra el año activo y activa el nuevo. Si faltan estudiantes sin resultado responde 409 con `{ "detalles": { "pendientes": 12 } }`; con `{ "forzar": true }` lo activa igual.

### PUT /admin/aulas/:id/asignaciones

```json
{ "asignaciones": [ { "cursoId": 8, "docenteId": 16 }, { "cursoId": 9, "docenteId": null } ] }
```

`docenteId: null` deja el curso sin profesor.

### POST /admin/personal

```json
{ "nombre": "Rosa Valverde", "email": "rosa.valverde@impulso.edu.pe", "rol": "DOCENTE" }
```

Responde 201 con la cuenta y su contraseña temporal. Para que un docente sea tutor se le asigna un aula (`PUT /admin/aulas/:id` con `tutorId`). Las cuentas no se borran: se desactivan con `PUT /admin/personal/:id` y `"activo": false`, así sus notas y registros se conservan.

---

## Portal de la familia

El apoderado entra con su DNI y ve a sus hijos. Lo que ve de cada hijo es lo mismo que ve el estudiante en su portal, sin el Top 5 ni el Top mejora (para no mostrar nombres de otros estudiantes), más su asistencia del mes y consejos para casa.

### GET /familia/hijos/:id/avance

```json
{
  "estudiante": { "id": 261, "nombres": "Fernanda", "apellidos": "Castro Salazar" },
  "actual": { "zona": "IMPULSO", "promedio": 12.8, "mejora": -1.4, "puesto": 20, "evaluados": 26 },
  "top5": [],
  "asistenciaDiaria": null,
  "consejos": [
    { "titulo": "Refuercen Comunicación", "texto": "Es su curso más bajo este mes (11,3). Pídale que le explique lo último que vio en clase..." }
  ]
}
```

Si el estudiante no es su hijo responde 403 "Solo puedes ver a tus hijos". Los consejos salen de `services/familia.js`: sus metas del mes, su curso más bajo si está en 13 o menos, y sus hábitos bajos (tareas, asistencia, puntualidad, lectura); como máximo cuatro.

### POST /aulas/:id/mensajes

```json
{ "estudianteId": null, "asunto": "Reunión de padres", "cuerpo": "Estimadas familias: ..." }
```

Con `estudianteId` va solo a la familia de ese estudiante; con `null`, a todas las familias del aula. `GET /aulas/:id/mensajes` devuelve cada mensaje con `destinatarios` y `leidos`.

### POST /admin/apoderados

```json
{ "nombre": "Rosa Quispe Mamani", "dni": "41234567", "telefono": "987654321",
  "hijos": [ { "estudianteId": 261, "parentesco": "Madre" } ] }
```

Responde 201 con la contraseña temporal (se ve una sola vez). Si el DNI ya existe responde 409: se busca al apoderado y se le vincula el hijo.

### POST /admin/apoderados/importar

```json
{ "filas": [ { "codigoEstudiante": "E20260002", "dni": "41234567", "nombre": "Rosa Quispe Mamani", "parentesco": "Madre" } ] }
```

Una fila por hijo. Los apoderados que ya existen (por DNI) solo se vinculan; los nuevos se crean con contraseña temporal. Si alguna fila tiene problemas no se guarda nada y se devuelven los problemas por fila.
