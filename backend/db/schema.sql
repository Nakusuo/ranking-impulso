-- Ranking Impulso: tablas del núcleo (flujo principal)
-- Se borra y se vuelve a crear todo cada vez que se ejecuta `npm run db:setup`.

DROP TABLE IF EXISTS notas, registros_mensuales, periodos, cursos, estudiantes, aulas, usuarios CASCADE;
DROP TYPE IF EXISTS rol_usuario, nivel_educativo;

CREATE TYPE rol_usuario AS ENUM ('TUTOR', 'DIRECTOR');
CREATE TYPE nivel_educativo AS ENUM ('PRIMARIA', 'SECUNDARIA');

CREATE TABLE usuarios (
  id            SERIAL PRIMARY KEY,
  nombre        VARCHAR(120) NOT NULL,
  email         VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  rol           rol_usuario  NOT NULL DEFAULT 'TUTOR',
  creado_en     TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE aulas (
  id       SERIAL PRIMARY KEY,
  nombre   VARCHAR(60)     NOT NULL,        -- ej. "3.° B"
  nivel    nivel_educativo NOT NULL,
  grado    SMALLINT        NOT NULL CHECK (grado BETWEEN 1 AND 6),
  tutor_id INTEGER         NOT NULL REFERENCES usuarios(id)
);

CREATE TABLE estudiantes (
  id        SERIAL PRIMARY KEY,
  nombres   VARCHAR(80) NOT NULL,
  apellidos VARCHAR(80) NOT NULL,
  codigo    VARCHAR(20) NOT NULL UNIQUE,
  aula_id   INTEGER     NOT NULL REFERENCES aulas(id),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE cursos (
  id         SERIAL PRIMARY KEY,
  nombre     VARCHAR(60)     NOT NULL,
  nivel      nivel_educativo NOT NULL,
  priorizado BOOLEAN         NOT NULL DEFAULT false,  -- los priorizados pesan doble en Rendimiento
  UNIQUE (nombre, nivel)
);

CREATE TABLE periodos (
  id   SERIAL PRIMARY KEY,
  anio SMALLINT NOT NULL,
  mes  SMALLINT NOT NULL CHECK (mes BETWEEN 1 AND 12),
  UNIQUE (anio, mes)
);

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

CREATE TABLE notas (
  id          SERIAL PRIMARY KEY,
  registro_id INTEGER  NOT NULL REFERENCES registros_mensuales(id) ON DELETE CASCADE,
  curso_id    INTEGER  NOT NULL REFERENCES cursos(id),
  nota        SMALLINT NOT NULL CHECK (nota BETWEEN 0 AND 20),
  UNIQUE (registro_id, curso_id)
);

CREATE INDEX idx_estudiantes_aula ON estudiantes(aula_id);
CREATE INDEX idx_registros_periodo ON registros_mensuales(periodo_id);
