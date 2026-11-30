# Seguridad

## Login con JSON Web Token (JWT)

```mermaid
sequenceDiagram
    actor U as Usuario
    participant F as Front
    participant A as API
    participant DB as PostgreSQL

    U->>F: Correo y contraseña
    F->>A: POST /api/auth/login
    A->>DB: Busca el usuario por correo
    DB-->>A: password_hash (bcrypt)
    A->>A: bcrypt.compare(contraseña, hash)
    alt Correcto
        A->>A: jwt.sign({ sub, rol, nombre }, JWT_SECRET, 8 h)
        A-->>F: 200 { token, usuario }
        F->>F: Guarda el token y programa el cierre al vencer
    else Incorrecto
        A-->>F: 401 "Correo o contraseña incorrectos"
    end

    Note over F,A: En cada petición privada
    F->>A: GET /api/aulas<br/>Authorization: Bearer <token>
    A->>A: requiereAuth: jwt.verify (firma y vencimiento)
    alt Token válido
        A-->>F: 200 datos
    else Falta, es falso o venció
        A-->>F: 401
        F->>F: Cierra la sesión y lleva al login
    end
```

### En el back-end

- `POST /auth/login` compara la contraseña con **bcrypt**; nunca se guarda ni se compara texto plano.
- Si falla, el mensaje es el mismo para correo o contraseña incorrectos, para no revelar qué cuentas existen.
- El token se firma con `JWT_SECRET` (64 caracteres aleatorios, solo en las variables de Vercel) y vence en 8 horas.
- El middleware `requiereAuth` ([`middleware/auth.js`](../backend/src/middleware/auth.js)) protege **todas** las rutas bajo `/api`, excepto login y health. Verifica la firma y el vencimiento; si el token venció responde "La sesión expiró".
- Con una **contraseña temporal** (cuenta nueva o restablecida), el middleware `exigirClaveDefinitiva` deja pasar solo `/auth/*`: el resto responde 403 hasta que la persona elija la suya. La nueva debe tener 8 caracteres o más, letras y números, y no contener su nombre, correo ni DNI.
- **Olvidé mi contraseña:** como el colegio no envía correos, `POST /auth/recuperar` solo deja un pedido. Responde lo mismo exista o no la cuenta (no revela quién está registrado) y guarda un solo pedido pendiente por persona. La dirección, la subdirección del nivel o el tutor (solo estudiantes y familias de su aula) confirma en persona quién lo pidió y crea una contraseña temporal.
- El **cron del cierre mensual** (`GET /api/cron/cierre-mensual`) es la única ruta sin JWT que cambia datos: exige `Authorization: Bearer <CRON_SECRET>`, una clave que solo conocen Vercel y la API.
- Además lee el usuario de la base en cada petición: el rol, el nivel (subdirección) y si la cuenta sigue activa salen de ahí, no del token. Así, desactivar una cuenta o cambiarle el rol corta su acceso al instante, sin esperar a que el token venza.

### En el front-end

- `RutaPrivada` ([`auth.jsx`](../frontend/src/auth.jsx)) impide entrar a cualquier pantalla sin sesión y redirige al login, recordando la página pedida.
- Al abrir la app, el token guardado se valida con `GET /auth/me`; si ya no sirve, se borra.
- Un temporizador cierra la sesión justo cuando el token vence.
- Si cualquier petición recibe 401, el cliente ([`api.js`](../frontend/src/api.js)) cierra la sesión y muestra el motivo en el login.

## Permisos por rol

Tener un token válido no basta. Hay dos controles más:

**1. Por rol**, según el prefijo de la ruta ([`app.js`](../backend/src/app.js), middleware `requiereRol`):

| Rutas | Roles |
|---|---|
| `/aulas`, `/estudiantes`, `/registros`, `/beneficios`, `/metas` | `DOCENTE` (solo si es tutor del aula), `DIRECTOR`, `SUBDIRECTOR` |
| `/mis-cursos`, `/pruebas`, `/reforzamiento`, `/observaciones` | `DOCENTE`, `DIRECTOR`, `SUBDIRECTOR` |
| `/direccion/*` | `DIRECTOR`, `SUBDIRECTOR` |
| `/admin/*` | `DIRECTOR` (las correcciones, también `SUBDIRECTOR`) |
| `/mi-avance`, `/mi-libreta` | `ESTUDIANTE` |
| `/familia/*` | `APODERADO` |

**2. Por dato**, dentro de cada ruta:

| Rol | Solo puede |
|---|---|
| `DOCENTE` tutor | Un docente con un aula a cargo (`aulas.tutor_id`): ver y modificar su aula, y ver sin editar las pruebas de su aula |
| `DOCENTE` | Registrar y corregir pruebas de los cursos que tiene asignados (`asignaciones`) |
| `ESTUDIANTE` | Ver solo sus propios datos (`estudiantes.usuario_id`), y en primaria sin su número de puesto |
| `APODERADO` | Ver solo a sus hijos (`vinculos_familia`) y los mensajes para ellos; nunca el ranking del aula ni nombres de otros estudiantes |
| `DOCENTE` | Ver el detalle de las aulas donde enseña (solo sus cursos) y dejar observaciones sobre sus estudiantes; solo el tutor del aula las marca como leídas |
| `SUBDIRECTOR` | Lo mismo que la dirección pero solo en su nivel (`usuarios.nivel`): aulas, panel, avance de notas, auditoría y correcciones. Ve las notas sin editarlas y no entra a la configuración del colegio |
| `DIRECTOR` | Todo |

Ejemplos de lo que la API bloquea:

| Intento | Respuesta |
|---|---|
| Un tutor abre el aula de otro cambiando el número en la URL | 403 "No tienes acceso a esta aula" |
| El profesor de Inglés edita una prueba de Matemática | 403 "Solo el profesor del curso puede registrar sus pruebas" |
| Un profesor que no es tutor pide el ranking de un aula | 403 "No tienes acceso a esta aula" |
| Un docente entra a `/api/admin/personal` | 403 "Tu rol no tiene acceso a esta sección" |
| La subdirección de primaria abre un aula de secundaria | 403 "No tienes acceso a esta aula" |
| La subdirección de primaria aprueba una corrección de secundaria | 403 "Esa corrección es de otro nivel" |
| Un profesor deja una observación de un curso que no dicta | 403 "Ese curso no lo dictas en esta aula" |
| Una cuenta desactivada sigue usando su token | 401 "Tu cuenta fue desactivada" (en la siguiente petición) |
| Alguien con una contraseña temporal pide sus cursos sin cambiarla | 403 "Debes cambiar tu contraseña temporal antes de continuar" |
| Un tutor atiende el pedido de contraseña de un profesor | 403 "Este pedido lo atiende la dirección" |
| Alguien llama al cron sin la clave | 401 "Clave del cron inválida" |
| Alguien cambia una nota de un año ya cerrado | 409 "El año escolar está cerrado" |
| Entra una cuenta desactivada (docente que se fue, estudiante retirado) | 403 "Tu cuenta está desactivada" |
| Un estudiante pide `/api/aulas` | 403 "Tu rol no tiene acceso a esta sección" |
| Un apoderado pide el avance de un estudiante que no es su hijo | 403 "Solo puedes ver a tus hijos" |
| Un profesor pone notas a un alumno de otra aula | 400 "Hay estudiantes que no pertenecen al aula" |

En el front, cada pantalla también está limitada por rol (`SoloRoles` en [`App.jsx`](../frontend/src/App.jsx)): si un estudiante escribe `/aulas/11/ranking` en la barra, vuelve a su inicio. Esto es solo comodidad: la protección real es la de la API.

## Otras medidas

| Medida | Dónde |
|---|---|
| HTTPS en front y API | Vercel |
| CORS: la API solo acepta peticiones del dominio del front | `CORS_ORIGIN` en `app.js` |
| Headers de seguridad (helmet) | `app.js` |
| Validación de toda entrada con Zod | `validacion.js` |
| Consultas parametrizadas (`$1`, `$2`) contra inyección SQL | todas las rutas |
| Límite de tamaño del cuerpo (100 KB) | `express.json` |
| Secretos solo en variables de entorno, nunca en el repositorio | `.gitignore`, Vercel |
| Errores internos sin detalles técnicos hacia el cliente | `errors.js` |
| Contraseñas temporales al crear cuentas: se muestran una sola vez y no se guardan legibles | `services/cuentas.js` |

## Datos personales

Los datos de prueba son ficticios. En un uso real, la información de menores se protege según la **Ley 29733 de Protección de Datos Personales**: acceso por rol, consentimiento de los padres y uso solo con fines pedagógicos. Cada cambio de una nota queda en `auditoria_notas` (quién, cuándo, nota anterior y nueva) y la dirección lo consulta en "Auditoría de notas"; nadie puede editar ese historial desde la app. El registro de quién **vio** qué datos (`auditoria_accesos`) queda como trabajo futuro.
