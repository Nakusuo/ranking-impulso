// Crea las tablas (borra las anteriores) y carga datos de prueba para la demo.
// Uso: npm run db:setup
import { readFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import pg from 'pg';

if (!process.env.DATABASE_URL) {
  console.error('Falta DATABASE_URL (ver .env.example)');
  process.exit(1);
}

const PASSWORD_DEMO = process.env.SEED_PASSWORD || 'Impulso2026';

// Generador aleatorio con semilla: siempre produce los mismos datos.
function aleatorio(semilla) {
  return () => {
    semilla |= 0;
    semilla = (semilla + 0x6d2b79f5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = aleatorio(2026);
const entre = (min, max) => Math.round(min + rnd() * (max - min));
const limitar = (n, min, max) => Math.min(max, Math.max(min, n));

const CURSOS = {
  PRIMARIA: [
    ['Comunicación', true],
    ['Matemática', true],
    ['Ciencia y Tecnología', false],
    ['Personal Social', false],
    ['Arte y Cultura', false],
  ],
  SECUNDARIA: [
    ['Comunicación', true],
    ['Matemática', true],
    ['Ciencia y Tecnología', true],
    ['Inglés', true],
    ['Ciencias Sociales', false],
    ['Educación Física', false],
  ],
};

// Perfil de cada estudiante: nota base de octubre y cuánto cambia en noviembre.
const AULAS = [
  {
    nombre: '3.° B',
    nivel: 'SECUNDARIA',
    grado: 3,
    tutor: 'tutor.secundaria',
    estudiantes: [
      ['Valeria', 'Huamán Torres', 17, 1],
      ['Diego', 'Quispe Ramos', 18, 0],
      ['Camila', 'Flores Mendoza', 16, 1],
      ['Mateo', 'Chávez Salazar', 15, 0],
      ['Lucía', 'Rojas Vargas', 16, -1],
      ['Sebastián', 'Castillo Paredes', 14, 1],
      ['Ariana', 'Gutiérrez León', 15, 0],
      ['Thiago', 'Mamani Cruz', 12, 3], // sale de la Zona Impulso
      ['Fernanda', 'Espinoza Ríos', 14, -1],
      ['Joaquín', 'Ccori Huanca', 11, 1],
      ['Ximena', 'Palomino Soto', 13, 2], // sale de la Zona Impulso
      ['Adrián', 'Villanueva Pérez', 10, 0],
      ['Renata', 'Ortiz Calderón', 14, 0, 'pendiente'],
      ['Gael', 'Navarro Ponce', 12, 1, 'pendiente'],
    ],
  },
  {
    nombre: '5.° A',
    nivel: 'PRIMARIA',
    grado: 5,
    tutor: 'tutor.primaria',
    estudiantes: [
      ['Sofía', 'Ramírez Quispe', 18, 0],
      ['Santiago', 'Torres Huamán', 16, 1],
      ['Valentina', 'Cruz Apaza', 17, 0],
      ['Emiliano', 'Vargas Condori', 15, 1],
      ['Isabella', 'Salas Ruiz', 14, 0],
      ['Benjamín', 'Coaquira Lima', 12, 2],
      ['Mía', 'Fernández Ccama', 15, -1],
      ['Lucas', 'Pacheco Rivas', 11, 1],
      ['Antonella', 'Medina Yupanqui', 13, 1],
      ['Nicolás', 'Aguilar Choque', 10, 2],
      ['Daniela', 'Cárdenas Ugarte', 14, 0, 'pendiente'],
      ['Gabriel', 'Inga Sulca', 12, 0, 'pendiente'],
    ],
  },
];

const PERIODOS = [
  [2026, 10],
  [2026, 11],
];

function datosDelMes(notaBase) {
  // Los hábitos y la convivencia acompañan, con algo de variación, al rendimiento.
  const nivel = (notaBase - 8) / 12; // 0 a 1 aprox.
  const pct = (centro) => limitar(Math.round(centro + entre(-8, 8)), 40, 100);
  const rub = () => limitar(Math.round(1 + nivel * 3 + (rnd() - 0.5) * 1.5), 1, 4);
  return {
    asistencia: pct(75 + nivel * 25),
    puntualidad: pct(70 + nivel * 28),
    tareas: pct(55 + nivel * 45),
    lectura: pct(50 + nivel * 45),
    participacion: rub(),
    respeto: rub(),
    equipo: rub(),
  };
}

async function main() {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
    await client.query(schema);
    console.log('✓ Tablas creadas');

    await client.query('BEGIN');
    const hash = await bcrypt.hash(PASSWORD_DEMO, 10);
    const usuarios = {};
    for (const [clave, nombre, rol] of [
      ['tutor.secundaria', 'Carmen Rojas', 'TUTOR'],
      ['tutor.primaria', 'Luis Mendoza', 'TUTOR'],
      ['director', 'Ana Torres', 'DIRECTOR'],
    ]) {
      const { rows } = await client.query(
        'INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES ($1, $2, $3, $4) RETURNING id',
        [nombre, `${clave}@impulso.edu.pe`, hash, rol],
      );
      usuarios[clave] = rows[0].id;
    }

    const cursos = {};
    for (const [nivel, lista] of Object.entries(CURSOS)) {
      cursos[nivel] = [];
      for (const [nombre, priorizado] of lista) {
        const { rows } = await client.query(
          'INSERT INTO cursos (nombre, nivel, priorizado) VALUES ($1, $2, $3) RETURNING id',
          [nombre, nivel, priorizado],
        );
        cursos[nivel].push(rows[0].id);
      }
    }

    const periodos = [];
    for (const [anio, mes] of PERIODOS) {
      const { rows } = await client.query('INSERT INTO periodos (anio, mes) VALUES ($1, $2) RETURNING id', [anio, mes]);
      periodos.push(rows[0].id);
    }

    let codigo = 1;
    let totalRegistros = 0;
    for (const aula of AULAS) {
      const { rows } = await client.query(
        'INSERT INTO aulas (nombre, nivel, grado, tutor_id) VALUES ($1, $2, $3, $4) RETURNING id',
        [aula.nombre, aula.nivel, aula.grado, usuarios[aula.tutor]],
      );
      const aulaId = rows[0].id;

      for (const [nombres, apellidos, base, cambio, estado] of aula.estudiantes) {
        const { rows: est } = await client.query(
          'INSERT INTO estudiantes (nombres, apellidos, codigo, aula_id) VALUES ($1, $2, $3, $4) RETURNING id',
          [nombres, apellidos, `E2026${String(codigo++).padStart(3, '0')}`, aulaId],
        );
        for (const [i, periodoId] of periodos.entries()) {
          const esUltimo = i === periodos.length - 1;
          if (esUltimo && estado === 'pendiente') continue; // se registra en vivo durante la demo
          const notaMes = base + (esUltimo ? cambio : 0);
          const d = datosDelMes(notaMes);
          const { rows: reg } = await client.query(
            `INSERT INTO registros_mensuales
               (estudiante_id, periodo_id, asistencia_pct, puntualidad_pct, tareas_pct, lectura_pct,
                conv_participacion, conv_respeto, conv_equipo)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
            [est[0].id, periodoId, d.asistencia, d.puntualidad, d.tareas, d.lectura, d.participacion, d.respeto, d.equipo],
          );
          for (const cursoId of cursos[aula.nivel]) {
            await client.query('INSERT INTO notas (registro_id, curso_id, nota) VALUES ($1, $2, $3)', [
              reg[0].id,
              cursoId,
              limitar(notaMes + entre(-2, 2), 0, 20),
            ]);
          }
          totalRegistros++;
        }
      }
    }
    await client.query('COMMIT');

    console.log(`✓ Datos de prueba: 3 usuarios, ${AULAS.length} aulas, ${codigo - 1} estudiantes, ${totalRegistros} registros mensuales`);
    console.log('\nCuentas de la demo (contraseña: ' + PASSWORD_DEMO + ')');
    console.log('  tutor.secundaria@impulso.edu.pe  → aula 3.° B (secundaria)');
    console.log('  tutor.primaria@impulso.edu.pe    → aula 5.° A (primaria)');
    console.log('  director@impulso.edu.pe          → ve todas las aulas');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('✗ Error:', err.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main();
