-- Ranking Impulso: tablas del sistema
-- Se borra y se vuelve a crear todo cada vez que se ejecuta `npm run db:setup`.
-- Cada colegio tiene su propia instalación (su propia base de datos).

DROP TABLE IF EXISTS sesiones_mentoria, mentorias, alertas_atendidas, cierres_mes, solicitudes_clave, observaciones, auditoria_notas, mensajes_leidos, mensajes, vinculos_familia, correcciones, asistencias, tipos_evaluacion, metas, decisiones_beneficio, beneficios, notas_prueba, pruebas, asignaciones,
  notas, registros_mensuales, periodos, tramos, cursos, matriculas, estudiantes, aulas, anios_escolares,
  colegio, usuarios CASCADE;
DROP TYPE IF EXISTS rol_usuario, nivel_educativo, estado_decision, estado_meta, tipo_beneficio,
  estado_anio, tipo_tramo, estado_estudiante, resultado_anio, estado_asistencia, estado_correccion, origen_cambio_nota, tipo_observacion,
  estado_solicitud, estado_mentoria, avance_sesion, tipo_alerta;

-- El tutor es un DOCENTE con un aula a su cargo (aulas.tutor_id): no es un rol aparte.
-- SUBDIRECTOR: ve todo lo de un solo nivel (usuarios.nivel), sin la configuración del colegio.
CREATE TYPE rol_usuario AS ENUM ('DIRECTOR', 'SUBDIRECTOR', 'DOCENTE', 'ESTUDIANTE', 'APODERADO');
CREATE TYPE nivel_educativo AS ENUM ('PRIMARIA', 'SECUNDARIA');
CREATE TYPE estado_decision AS ENUM ('APROBADO', 'DESCARTADO');
CREATE TYPE estado_meta AS ENUM ('EN_CURSO', 'LOGRADA', 'NO_LOGRADA');
CREATE TYPE tipo_beneficio AS ENUM ('RECONOCIMIENTO', 'OPORTUNIDAD', 'APOYO');
CREATE TYPE estado_anio AS ENUM ('PREPARACION', 'ACTIVO', 'CERRADO');
CREATE TYPE tipo_tramo AS ENUM ('BIMESTRE', 'TRIMESTRE');
CREATE TYPE estado_estudiante AS ENUM ('ACTIVO', 'RETIRADO', 'EGRESADO');
CREATE TYPE resultado_anio AS ENUM ('PROMOVIDO', 'REPITE', 'RETIRADO', 'EGRESADO');
CREATE TYPE estado_asistencia AS ENUM ('PRESENTE', 'TARDE', 'FALTA', 'JUSTIFICADA');
CREATE TYPE estado_correccion AS ENUM ('PENDIENTE', 'APROBADA', 'RECHAZADA');
CREATE TYPE origen_cambio_nota AS ENUM ('REGISTRO', 'CORRECCION', 'ELIMINACION');
CREATE TYPE tipo_observacion AS ENUM ('ACADEMICA', 'CONDUCTA', 'POSITIVA');
CREATE TYPE estado_solicitud AS ENUM ('PENDIENTE', 'ATENDIDA', 'DESCARTADA');
CREATE TYPE estado_mentoria AS ENUM ('ACTIVA', 'TERMINADA');
CREATE TYPE avance_sesion AS ENUM ('BIEN', 'REGULAR', 'DIFICIL');
CREATE TYPE tipo_alerta AS ENUM ('BAJO_13', 'BAJA_FUERTE', 'FALTAS');

/* ---------- El colegio (una sola fila) ---------- */

CREATE TABLE colegio (
  id               SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  nombre           VARCHAR(120) NOT NULL,
  codigo_modular   VARCHAR(20),
  ugel             VARCHAR(80),
  direccion        VARCHAR(160),
  dominio_correo   VARCHAR(80)  NOT NULL,          -- correos de las cuentas: alumnos.<dominio>
  tiene_primaria   BOOLEAN      NOT NULL DEFAULT true,
  tiene_secundaria BOOLEAN      NOT NULL DEFAULT true,
  CHECK (tiene_primaria OR tiene_secundaria)
);

/* ---------- Personas ---------- */

CREATE TABLE usuarios (
  id                    SERIAL PRIMARY KEY,
  nombre                VARCHAR(120) NOT NULL,
  email                 VARCHAR(160) UNIQUE,                    -- los apoderados pueden no tener correo
  dni                   VARCHAR(12)  UNIQUE,                    -- para entrar con el DNI (apoderados)
  telefono              VARCHAR(20),
  password_hash         VARCHAR(100) NOT NULL,
  rol                   rol_usuario  NOT NULL,
  nivel                 nivel_educativo,                         -- solo subdirección: el nivel que ve
  activo                BOOLEAN      NOT NULL DEFAULT true,   -- inactivo: no puede entrar
  debe_cambiar_password BOOLEAN      NOT NULL DEFAULT false,  -- contraseña temporal
  creado_en             TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CHECK (email IS NOT NULL OR dni IS NOT NULL),
  CHECK ((rol = 'SUBDIRECTOR') = (nivel IS NOT NULL))
);

/* ---------- Año escolar ---------- */

CREATE TABLE anios_escolares (
  id         SERIAL PRIMARY KEY,
  anio       SMALLINT    NOT NULL UNIQUE,
  mes_inicio SMALLINT    NOT NULL CHECK (mes_inicio BETWEEN 1 AND 12),
  mes_fin    SMALLINT    NOT NULL CHECK (mes_fin BETWEEN 1 AND 12),
  tipo_tramo tipo_tramo  NOT NULL DEFAULT 'BIMESTRE',
  estado     estado_anio NOT NULL DEFAULT 'PREPARACION',
  CHECK (mes_fin >= mes_inicio)
);
-- Solo un año activo a la vez
CREATE UNIQUE INDEX un_anio_activo ON anios_escolares ((true)) WHERE estado = 'ACTIVO';

-- Bimestres o trimestres del año
CREATE TABLE tramos (
  id         SERIAL PRIMARY KEY,
  anio_id    INTEGER  NOT NULL REFERENCES anios_escolares(id) ON DELETE CASCADE,
  numero     SMALLINT NOT NULL,
  mes_inicio SMALLINT NOT NULL CHECK (mes_inicio BETWEEN 1 AND 12),
  mes_fin    SMALLINT NOT NULL CHECK (mes_fin BETWEEN 1 AND 12),
  cerrado    BOOLEAN  NOT NULL DEFAULT false,   -- cerrado: sus notas solo cambian con una corrección autorizada
  cerrado_en  TIMESTAMPTZ,
  cerrado_por INTEGER REFERENCES usuarios(id),
  UNIQUE (anio_id, numero),
  CHECK (mes_fin >= mes_inicio)
);

-- Meses del año escolar
CREATE TABLE periodos (
  id      SERIAL PRIMARY KEY,
  anio_id INTEGER  NOT NULL REFERENCES anios_escolares(id) ON DELETE CASCADE,
  anio    SMALLINT NOT NULL,
  mes     SMALLINT NOT NULL CHECK (mes BETWEEN 1 AND 12),
  UNIQUE (anio, mes)
);

/* ---------- Aulas, estudiantes y matrículas ---------- */

-- Cada año tiene sus propias aulas: así el historial de años anteriores no se pierde.
CREATE TABLE aulas (
  id       SERIAL PRIMARY KEY,
  anio_id  INTEGER         NOT NULL REFERENCES anios_escolares(id),
  nivel    nivel_educativo NOT NULL,
  grado    SMALLINT        NOT NULL CHECK (grado BETWEEN 1 AND 6),
  seccion  VARCHAR(3)      NOT NULL,
  nombre   VARCHAR(12)     GENERATED ALWAYS AS (grado::text || '.° ' || seccion) STORED, -- ej. "3.° B"
  tutor_id INTEGER         REFERENCES usuarios(id),
  UNIQUE (anio_id, nivel, grado, seccion),
  CHECK (nivel = 'PRIMARIA' OR grado <= 5)
);

CREATE TABLE estudiantes (
  id         SERIAL PRIMARY KEY,
  nombres    VARCHAR(80) NOT NULL,
  apellidos  VARCHAR(80) NOT NULL,
  codigo     VARCHAR(20) NOT NULL UNIQUE,
  dni        VARCHAR(12) UNIQUE,
  estado     estado_estudiante NOT NULL DEFAULT 'ACTIVO',
  usuario_id INTEGER     UNIQUE REFERENCES usuarios(id) ON DELETE SET NULL, -- su cuenta para entrar al portal
  creado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- En qué aula estuvo cada estudiante cada año, y cómo terminó el año
CREATE TABLE matriculas (
  id            SERIAL PRIMARY KEY,
  estudiante_id INTEGER NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
  aula_id       INTEGER NOT NULL REFERENCES aulas(id),
  anio_id       INTEGER NOT NULL REFERENCES anios_escolares(id),
  resultado     resultado_anio,                 -- se llena al cerrar el año
  UNIQUE (estudiante_id, anio_id)               -- un aula por año
);

/* ---------- Cursos y profesores ---------- */

CREATE TABLE cursos (
  id         SERIAL PRIMARY KEY,
  nombre     VARCHAR(60)     NOT NULL,
  nivel      nivel_educativo NOT NULL,
  priorizado BOOLEAN         NOT NULL DEFAULT false,  -- los priorizados pesan doble en Rendimiento
  activo     BOOLEAN         NOT NULL DEFAULT true,   -- inactivo: ya no se dicta, pero se guarda su historial
  UNIQUE (nombre, nivel)
);

-- Qué profesor dicta qué curso en qué aula
CREATE TABLE asignaciones (
  id         SERIAL PRIMARY KEY,
  docente_id INTEGER NOT NULL REFERENCES usuarios(id),
  aula_id    INTEGER NOT NULL REFERENCES aulas(id) ON DELETE CASCADE,
  curso_id   INTEGER NOT NULL REFERENCES cursos(id),
  UNIQUE (aula_id, curso_id)                  -- un profesor por curso en cada aula
);

/* ---------- Evaluaciones (las registra el profesor del curso) ---------- */

-- Tipos de evaluación con su peso (los configura la dirección). El promedio del curso en un periodo
-- primero promedia las notas de cada tipo y luego combina los tipos según su peso.
CREATE TABLE tipos_evaluacion (
  id     SERIAL PRIMARY KEY,
  nombre VARCHAR(40) NOT NULL UNIQUE,
  peso   SMALLINT    NOT NULL CHECK (peso BETWEEN 1 AND 100),
  activo BOOLEAN     NOT NULL DEFAULT true,
  orden  SMALLINT    NOT NULL DEFAULT 0
);

-- Cada evaluación (prueba semanal, tarea, examen...) de un curso en un aula. La tabla conserva el nombre "pruebas".
CREATE TABLE pruebas (
  id         SERIAL PRIMARY KEY,
  aula_id    INTEGER  NOT NULL REFERENCES aulas(id),
  curso_id   INTEGER  NOT NULL REFERENCES cursos(id),
  periodo_id INTEGER  NOT NULL REFERENCES periodos(id),  -- el mes de la fecha
  tipo_id    INTEGER  NOT NULL REFERENCES tipos_evaluacion(id),
  semana     SMALLINT NOT NULL CHECK (semana BETWEEN 1 AND 5), -- semana del mes, se calcula con la fecha
  fecha      DATE     NOT NULL,
  tema       VARCHAR(120) NOT NULL,
  creado_por INTEGER  REFERENCES usuarios(id),
  creado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE notas_prueba (
  prueba_id     INTEGER  NOT NULL REFERENCES pruebas(id) ON DELETE CASCADE,
  estudiante_id INTEGER  NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
  nota          SMALLINT NOT NULL CHECK (nota BETWEEN 0 AND 20),
  PRIMARY KEY (prueba_id, estudiante_id)
);

-- Pedidos para cambiar una nota de un bimestre cerrado. La dirección los aprueba o rechaza.
CREATE TABLE correcciones (
  id            SERIAL PRIMARY KEY,
  prueba_id     INTEGER  NOT NULL REFERENCES pruebas(id) ON DELETE CASCADE,
  estudiante_id INTEGER  NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
  nota_anterior SMALLINT CHECK (nota_anterior BETWEEN 0 AND 20),
  nota_nueva    SMALLINT CHECK (nota_nueva BETWEEN 0 AND 20),   -- null: quitar la nota
  motivo        VARCHAR(255) NOT NULL,
  estado        estado_correccion NOT NULL DEFAULT 'PENDIENTE',
  solicitada_por INTEGER REFERENCES usuarios(id),
  solicitada_en  TIMESTAMPTZ NOT NULL DEFAULT now(),
  decidida_por   INTEGER REFERENCES usuarios(id),
  decidida_en    TIMESTAMPTZ,
  comentario     VARCHAR(255)
);
-- Un solo pedido pendiente por nota
CREATE UNIQUE INDEX un_correccion_pendiente ON correcciones (prueba_id, estudiante_id) WHERE estado = 'PENDIENTE';

-- Auditoría: cada nota que se pone, cambia o quita, con quién y cuándo. Guarda copia del aula, el curso
-- y la evaluación para que el historial siga legible aunque la evaluación se borre.
CREATE TABLE auditoria_notas (
  id               BIGSERIAL PRIMARY KEY,
  prueba_id        INTEGER  REFERENCES pruebas(id) ON DELETE SET NULL,
  aula_id          INTEGER  NOT NULL REFERENCES aulas(id) ON DELETE CASCADE,
  curso_id         INTEGER  NOT NULL REFERENCES cursos(id),
  estudiante_id    INTEGER  NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
  fecha_evaluacion DATE     NOT NULL,
  tema             VARCHAR(120) NOT NULL,
  nota_anterior    SMALLINT CHECK (nota_anterior BETWEEN 0 AND 20),  -- null: no tenía nota
  nota_nueva       SMALLINT CHECK (nota_nueva BETWEEN 0 AND 20),     -- null: se quitó
  origen           origen_cambio_nota NOT NULL,
  correccion_id    INTEGER  REFERENCES correcciones(id) ON DELETE SET NULL,
  usuario_id       INTEGER  REFERENCES usuarios(id),
  creado_en        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (nota_anterior IS DISTINCT FROM nota_nueva)
);

/* ---------- Asistencia diaria (la pasa el tutor o un profesor del aula) ---------- */

CREATE TABLE asistencias (
  estudiante_id  INTEGER NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
  aula_id        INTEGER NOT NULL REFERENCES aulas(id),
  fecha          DATE    NOT NULL,
  estado         estado_asistencia NOT NULL,
  registrado_por INTEGER REFERENCES usuarios(id),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (estudiante_id, fecha)            -- un estado por estudiante y día
);

/* ---------- Hábitos y convivencia del mes (los registra el tutor) ---------- */

CREATE TABLE registros_mensuales (
  id                 SERIAL PRIMARY KEY,
  estudiante_id      INTEGER  NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
  periodo_id         INTEGER  NOT NULL REFERENCES periodos(id),
  asistencia_pct     SMALLINT NOT NULL CHECK (asistencia_pct  BETWEEN 0 AND 100),
  puntualidad_pct    SMALLINT NOT NULL CHECK (puntualidad_pct BETWEEN 0 AND 100),
  tareas_pct         SMALLINT NOT NULL CHECK (tareas_pct      BETWEEN 0 AND 100),
  lectura_pct        SMALLINT NOT NULL CHECK (lectura_pct     BETWEEN 0 AND 100),
  conv_participacion SMALLINT NOT NULL CHECK (conv_participacion BETWEEN 1 AND 4),
  conv_respeto       SMALLINT NOT NULL CHECK (conv_respeto       BETWEEN 1 AND 4),
  conv_equipo        SMALLINT NOT NULL CHECK (conv_equipo        BETWEEN 1 AND 4),
  actualizado_en     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (estudiante_id, periodo_id)          -- un registro por estudiante y mes
);

/* ---------- Familias: apoderados y mensajes del tutor ---------- */

-- Qué apoderado (usuario con rol APODERADO) ve a qué estudiante
CREATE TABLE vinculos_familia (
  apoderado_id  INTEGER     NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  estudiante_id INTEGER     NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
  parentesco    VARCHAR(30) NOT NULL DEFAULT 'Apoderado',
  PRIMARY KEY (apoderado_id, estudiante_id)
);

-- Mensajes del tutor (o la dirección) a la familia de un estudiante o a todas las familias del aula
CREATE TABLE mensajes (
  id            SERIAL PRIMARY KEY,
  aula_id       INTEGER      NOT NULL REFERENCES aulas(id) ON DELETE CASCADE,
  estudiante_id INTEGER      REFERENCES estudiantes(id) ON DELETE CASCADE,  -- null: para toda el aula
  autor_id      INTEGER      REFERENCES usuarios(id),
  asunto        VARCHAR(120) NOT NULL,
  cuerpo        TEXT         NOT NULL CHECK (length(cuerpo) <= 2000),
  creado_en     TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE mensajes_leidos (
  mensaje_id INTEGER     NOT NULL REFERENCES mensajes(id) ON DELETE CASCADE,
  usuario_id INTEGER     NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  leido_en   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (mensaje_id, usuario_id)
);

-- Observaciones de un profesor sobre un estudiante, para que las lea el tutor del aula
CREATE TABLE observaciones (
  id            SERIAL PRIMARY KEY,
  estudiante_id INTEGER      NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
  aula_id       INTEGER      NOT NULL REFERENCES aulas(id) ON DELETE CASCADE,
  curso_id      INTEGER      REFERENCES cursos(id),            -- null: no es de un curso en particular
  autor_id      INTEGER      REFERENCES usuarios(id),
  tipo          tipo_observacion NOT NULL DEFAULT 'ACADEMICA',
  texto         VARCHAR(600) NOT NULL,
  creado_en     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  leida_en      TIMESTAMPTZ,                                   -- cuando el tutor la marcó como leída
  leida_por     INTEGER      REFERENCES usuarios(id)
);

/* ---------- Automatizaciones (Parte 5) ---------- */

-- Pedidos de "olvidé mi contraseña". Sin correo: los atiende la dirección (o el tutor, si es de su aula)
-- creando una contraseña temporal que la persona debe cambiar al entrar.
CREATE TABLE solicitudes_clave (
  id          SERIAL PRIMARY KEY,
  usuario_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  estado      estado_solicitud NOT NULL DEFAULT 'PENDIENTE',
  creada_en   TIMESTAMPTZ NOT NULL DEFAULT now(),
  atendida_por INTEGER REFERENCES usuarios(id),
  atendida_en  TIMESTAMPTZ
);
-- Un solo pedido pendiente por persona (pedirlo de nuevo no crea otro)
CREATE UNIQUE INDEX un_solicitud_pendiente ON solicitudes_clave (usuario_id) WHERE estado = 'PENDIENTE';

-- Cierre mensual: foto del ranking de cada aula al terminar el mes. Desde ahí el ranking de ese mes ya no cambia.
CREATE TABLE cierres_mes (
  aula_id    INTEGER NOT NULL REFERENCES aulas(id) ON DELETE CASCADE,
  periodo_id INTEGER NOT NULL REFERENCES periodos(id) ON DELETE CASCADE,
  resultado  JSONB   NOT NULL,                      -- la salida de calcularRanking (services/indice.js)
  automatico BOOLEAN NOT NULL DEFAULT true,          -- false: lo cerró la dirección a mano
  cerrado_por INTEGER REFERENCES usuarios(id),
  cerrado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (aula_id, periodo_id)
);

-- Alertas tempranas que el tutor ya atendió (las alertas se calculan al consultar)
CREATE TABLE alertas_atendidas (
  estudiante_id INTEGER    NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
  periodo_id    INTEGER    NOT NULL REFERENCES periodos(id),
  tipo          tipo_alerta NOT NULL,
  comentario    VARCHAR(255),
  atendida_por  INTEGER    REFERENCES usuarios(id),
  atendida_en   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (estudiante_id, periodo_id, tipo)
);

-- Mentoría par: un estudiante del Top 5 acompaña a un compañero de la Zona Impulso
CREATE TABLE mentorias (
  id            SERIAL PRIMARY KEY,
  aula_id       INTEGER NOT NULL REFERENCES aulas(id) ON DELETE CASCADE,
  mentor_id     INTEGER NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
  mentoreado_id INTEGER NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
  curso_id      INTEGER REFERENCES cursos(id),       -- el curso en el que más lo ayuda (opcional)
  objetivo      VARCHAR(200) NOT NULL,
  estado        estado_mentoria NOT NULL DEFAULT 'ACTIVA',
  inicio        DATE NOT NULL DEFAULT current_date,
  fin           DATE,
  creada_por    INTEGER REFERENCES usuarios(id),
  creada_en     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (mentor_id <> mentoreado_id)
);
-- Cada estudiante tiene a lo más un mentor activo
CREATE UNIQUE INDEX un_mentoria_activa ON mentorias (mentoreado_id) WHERE estado = 'ACTIVA';

CREATE TABLE sesiones_mentoria (
  id             SERIAL PRIMARY KEY,
  mentoria_id    INTEGER NOT NULL REFERENCES mentorias(id) ON DELETE CASCADE,
  fecha          DATE    NOT NULL,
  tema           VARCHAR(120) NOT NULL,
  asistio        BOOLEAN NOT NULL DEFAULT true,
  avance         avance_sesion,                      -- cómo le fue (null si no asistió)
  nota           VARCHAR(300),
  registrada_por INTEGER REFERENCES usuarios(id),
  creada_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (mentoria_id, fecha)
);

/* ---------- Beneficios e impulsos ---------- */

-- Catálogo: qué beneficios existen (las reglas que los proponen están en services/beneficios.js)
CREATE TABLE beneficios (
  codigo      VARCHAR(40) PRIMARY KEY,
  nombre      VARCHAR(80) NOT NULL,
  descripcion VARCHAR(255) NOT NULL,
  tipo        tipo_beneficio NOT NULL,
  anual       BOOLEAN NOT NULL DEFAULT false   -- se decide con el promedio del año, no del mes
);

-- Lo que el tutor decidió sobre cada propuesta. Lo aprobado no se quita aunque el estudiante baje después.
CREATE TABLE decisiones_beneficio (
  id               SERIAL PRIMARY KEY,
  estudiante_id    INTEGER NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
  beneficio_codigo VARCHAR(40) NOT NULL REFERENCES beneficios(codigo),
  periodo_id       INTEGER NOT NULL REFERENCES periodos(id),
  estado           estado_decision NOT NULL,
  motivo           VARCHAR(255) NOT NULL,
  decidido_por     INTEGER REFERENCES usuarios(id),
  decidido_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (estudiante_id, beneficio_codigo, periodo_id)
);

-- Impulsos: metas cortas del plan de apoyo (Zona Impulso)
CREATE TABLE metas (
  id            SERIAL PRIMARY KEY,
  estudiante_id INTEGER NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
  periodo_id    INTEGER NOT NULL REFERENCES periodos(id),
  descripcion   VARCHAR(200) NOT NULL,
  estado        estado_meta NOT NULL DEFAULT 'EN_CURSO',
  creada_por    INTEGER REFERENCES usuarios(id),
  creada_en     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_matriculas_aula ON matriculas(aula_id);
CREATE INDEX idx_aulas_anio ON aulas(anio_id);
CREATE INDEX idx_periodos_anio ON periodos(anio_id);
CREATE INDEX idx_registros_periodo ON registros_mensuales(periodo_id);
CREATE INDEX idx_pruebas_aula_periodo ON pruebas(aula_id, periodo_id);
CREATE INDEX idx_pruebas_aula_curso ON pruebas(aula_id, curso_id);
CREATE INDEX idx_asistencias_aula_fecha ON asistencias(aula_id, fecha);
CREATE INDEX idx_correcciones_estado ON correcciones(estado);
CREATE INDEX idx_vinculos_estudiante ON vinculos_familia(estudiante_id);
CREATE INDEX idx_mensajes_aula ON mensajes(aula_id, creado_en DESC);
CREATE INDEX idx_notas_prueba_estudiante ON notas_prueba(estudiante_id);
CREATE INDEX idx_asignaciones_docente ON asignaciones(docente_id);
CREATE INDEX idx_metas_estudiante ON metas(estudiante_id);
CREATE INDEX idx_decisiones_estudiante ON decisiones_beneficio(estudiante_id);
CREATE INDEX idx_auditoria_aula ON auditoria_notas(aula_id, creado_en DESC);
CREATE INDEX idx_auditoria_estudiante ON auditoria_notas(estudiante_id);
CREATE INDEX idx_auditoria_fecha ON auditoria_notas(creado_en DESC);
CREATE INDEX idx_observaciones_aula ON observaciones(aula_id, creado_en DESC);
CREATE INDEX idx_observaciones_estudiante ON observaciones(estudiante_id);
CREATE INDEX idx_mentorias_aula ON mentorias(aula_id);
CREATE INDEX idx_sesiones_mentoria ON sesiones_mentoria(mentoria_id, fecha DESC);
CREATE INDEX idx_solicitudes_estado ON solicitudes_clave(estado);
