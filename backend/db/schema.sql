-- Ranking Impulso: tablas del sistema
-- Se borra y se vuelve a crear todo cada vez que se ejecuta `npm run db:setup`.
-- Cada colegio tiene su propia instalación (su propia base de datos).

DROP TABLE IF EXISTS metas, decisiones_beneficio, beneficios, notas_prueba, pruebas, asignaciones,
  notas, registros_mensuales, periodos, tramos, cursos, matriculas, estudiantes, aulas, anios_escolares,
  colegio, usuarios CASCADE;
DROP TYPE IF EXISTS rol_usuario, nivel_educativo, estado_decision, estado_meta, tipo_beneficio,
  estado_anio, tipo_tramo, estado_estudiante, resultado_anio;

-- El tutor es un DOCENTE con un aula a su cargo (aulas.tutor_id): no es un rol aparte.
CREATE TYPE rol_usuario AS ENUM ('DIRECTOR', 'DOCENTE', 'ESTUDIANTE');
CREATE TYPE nivel_educativo AS ENUM ('PRIMARIA', 'SECUNDARIA');
CREATE TYPE estado_decision AS ENUM ('APROBADO', 'DESCARTADO');
CREATE TYPE estado_meta AS ENUM ('EN_CURSO', 'LOGRADA', 'NO_LOGRADA');
CREATE TYPE tipo_beneficio AS ENUM ('RECONOCIMIENTO', 'OPORTUNIDAD', 'APOYO');
CREATE TYPE estado_anio AS ENUM ('PREPARACION', 'ACTIVO', 'CERRADO');
CREATE TYPE tipo_tramo AS ENUM ('BIMESTRE', 'TRIMESTRE');
CREATE TYPE estado_estudiante AS ENUM ('ACTIVO', 'RETIRADO', 'EGRESADO');
CREATE TYPE resultado_anio AS ENUM ('PROMOVIDO', 'REPITE', 'RETIRADO', 'EGRESADO');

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
  email                 VARCHAR(160) NOT NULL UNIQUE,
  password_hash         VARCHAR(100) NOT NULL,
  rol                   rol_usuario  NOT NULL,
  activo                BOOLEAN      NOT NULL DEFAULT true,   -- inactivo: no puede entrar
  debe_cambiar_password BOOLEAN      NOT NULL DEFAULT false,  -- contraseña temporal
  creado_en             TIMESTAMPTZ  NOT NULL DEFAULT now()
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
  cerrado    BOOLEAN  NOT NULL DEFAULT false,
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

/* ---------- Pruebas semanales (las registra el profesor del curso) ---------- */

CREATE TABLE pruebas (
  id         SERIAL PRIMARY KEY,
  aula_id    INTEGER  NOT NULL REFERENCES aulas(id),
  curso_id   INTEGER  NOT NULL REFERENCES cursos(id),
  periodo_id INTEGER  NOT NULL REFERENCES periodos(id),
  semana     SMALLINT NOT NULL CHECK (semana BETWEEN 1 AND 5),
  fecha      DATE     NOT NULL,
  tema       VARCHAR(120) NOT NULL,
  creado_por INTEGER  REFERENCES usuarios(id),
  creado_en  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (aula_id, curso_id, periodo_id, semana) -- una prueba por curso y semana
);

CREATE TABLE notas_prueba (
  prueba_id     INTEGER  NOT NULL REFERENCES pruebas(id) ON DELETE CASCADE,
  estudiante_id INTEGER  NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
  nota          SMALLINT NOT NULL CHECK (nota BETWEEN 0 AND 20),
  PRIMARY KEY (prueba_id, estudiante_id)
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
CREATE INDEX idx_notas_prueba_estudiante ON notas_prueba(estudiante_id);
CREATE INDEX idx_asignaciones_docente ON asignaciones(docente_id);
CREATE INDEX idx_metas_estudiante ON metas(estudiante_id);
CREATE INDEX idx_decisiones_estudiante ON decisiones_beneficio(estudiante_id);
