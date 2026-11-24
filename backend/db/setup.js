// Crea las tablas (borra las anteriores) y carga datos de prueba realistas.
// Uso: npm run db:setup
//
// Simula un colegio con 13 aulas (primaria y secundaria), unos 25 estudiantes por aula
// y registros mensuales de marzo a noviembre de 2026. Todos los nombres son ficticios.
import { readFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import pg from 'pg';

if (!process.env.DATABASE_URL) {
  console.error('Falta DATABASE_URL (ver .env.example)');
  process.exit(1);
}

const PASSWORD_DEMO = process.env.SEED_PASSWORD || 'Impulso2026';
const ANIO = 2026;
const MESES = [3, 4, 5, 6, 7, 8, 9, 10, 11]; // año escolar: marzo a noviembre
const PENDIENTES_ULTIMO_MES = 2; // por aula, para registrarlos en vivo en la demo

/* ---------- Azar con semilla: siempre genera los mismos datos ---------- */

let semilla = 20260314;
function rnd() {
  semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const normal = (media = 0, desv = 1) =>
  media + desv * Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
const elegir = (lista) => lista[Math.floor(rnd() * lista.length)];
const limitar = (n, min, max) => Math.min(max, Math.max(min, n));
const entero = (n, min, max) => limitar(Math.round(n), min, max);

/* ---------- Catálogos ---------- */

const NOMBRES = [
  'Valeria', 'Camila', 'Lucía', 'Ariana', 'Ximena', 'Fernanda', 'Renata', 'Sofía', 'Valentina', 'Isabella',
  'Mía', 'Antonella', 'Daniela', 'Luana', 'Kiara', 'Abigail', 'Nicole', 'Alessandra', 'Mariana', 'Allison',
  'Brianna', 'Jimena', 'Rafaela', 'Zoe', 'Danna', 'Milagros', 'Rosa', 'Andrea', 'Fabiana', 'Thaís',
  'Diego', 'Mateo', 'Sebastián', 'Thiago', 'Joaquín', 'Adrián', 'Gael', 'Santiago', 'Emiliano', 'Benjamín',
  'Lucas', 'Nicolás', 'Gabriel', 'Leonardo', 'Alessandro', 'Fabricio', 'Rodrigo', 'Piero', 'Jhon', 'Bruno',
  'Dylan', 'Jeremy', 'Franco', 'Josué', 'Anthony', 'Eduardo', 'Renzo', 'Ángel', 'Matías', 'Kevin',
];
const APELLIDOS = [
  'Quispe', 'Huamán', 'Flores', 'Mamani', 'Rojas', 'Chávez', 'Torres', 'Ramos', 'Mendoza', 'Vargas',
  'Castillo', 'Gutiérrez', 'Espinoza', 'Salazar', 'Cruz', 'Ccori', 'Huanca', 'Palomino', 'Villanueva', 'Pérez',
  'Ortiz', 'Navarro', 'Condori', 'Apaza', 'Ramírez', 'Fernández', 'Pacheco', 'Medina', 'Yupanqui', 'Aguilar',
  'Choque', 'Cárdenas', 'Inga', 'Sulca', 'Ugarte', 'Ccama', 'Coaquira', 'Lima', 'Salas', 'Ruiz',
  'León', 'Paredes', 'Soto', 'Ríos', 'Calderón', 'Ponce', 'Díaz', 'Gómez', 'Sánchez', 'Reyes',
  'Morales', 'Herrera', 'Castro', 'Vega', 'Campos', 'Cáceres', 'Zevallos', 'Loayza', 'Tello', 'Arias',
  'Alvarado', 'Benites', 'Saavedra', 'Tapia', 'Valdivia', 'Zúñiga', 'Ticona', 'Poma', 'Rivera', 'Lozano',
];

// [nombre, priorizado, dificultad] La dificultad mueve un poco la nota típica del curso.
const CURSOS = {
  PRIMARIA: [
    ['Comunicación', true, 0],
    ['Matemática', true, -0.6],
    ['Ciencia y Tecnología', false, -0.2],
    ['Personal Social', false, 0.3],
    ['Arte y Cultura', false, 0.9],
    ['Educación Física', false, 1.1],
  ],
  SECUNDARIA: [
    ['Comunicación', true, 0],
    ['Matemática', true, -0.9],
    ['Ciencia y Tecnología', true, -0.5],
    ['Inglés', true, -0.4],
    ['Ciencias Sociales', false, 0.2],
    ['Desarrollo Personal, Ciudadanía y Cívica', false, 0.6],
    ['Educación para el Trabajo', false, 0.7],
    ['Educación Física', false, 1.2],
  ],
};

// [aula, nivel, grado, correo del tutor, nombre del tutor]
const AULAS = [
  ['1.° A', 'PRIMARIA', 1, 'gladys.paredes', 'Gladys Paredes'],
  ['2.° A', 'PRIMARIA', 2, 'jorge.salinas', 'Jorge Salinas'],
  ['3.° A', 'PRIMARIA', 3, 'patricia.nunez', 'Patricia Núñez'],
  ['4.° A', 'PRIMARIA', 4, 'raul.chumpitaz', 'Raúl Chumpitaz'],
  ['5.° A', 'PRIMARIA', 5, 'tutor.primaria', 'Luis Mendoza'],
  ['5.° B', 'PRIMARIA', 5, 'elena.quiroz', 'Elena Quiroz'],
  ['6.° A', 'PRIMARIA', 6, 'marco.villena', 'Marco Villena'],
  ['1.° A', 'SECUNDARIA', 1, 'silvia.cornejo', 'Silvia Cornejo'],
  ['2.° A', 'SECUNDARIA', 2, 'hector.lazo', 'Héctor Lazo'],
  ['3.° A', 'SECUNDARIA', 3, 'monica.bravo', 'Mónica Bravo'],
  ['3.° B', 'SECUNDARIA', 3, 'tutor.secundaria', 'Carmen Rojas'],
  ['4.° A', 'SECUNDARIA', 4, 'victor.huerta', 'Víctor Huerta'],
  ['5.° A', 'SECUNDARIA', 5, 'rocio.angulo', 'Rocío Angulo'],
];

/* ---------- Simulación de un estudiante ---------- */

function crearPerfil(cursos) {
  const capacidad = limitar(normal(14, 2.3), 8, 19); // nota típica en marzo
  const enApoyo = capacidad <= 13;
  // Tendencia mensual: quienes entran a la Zona Impulso suelen mejorar con el plan de apoyo.
  const tendencia = enApoyo ? normal(0.22, 0.2) : normal(0.02, 0.15);
  return {
    capacidad,
    tendencia,
    fortalezas: cursos.map(() => normal(0, 1.2)), // cursos que se le dan mejor o peor
    constancia: limitar(normal(0, 1), -2.5, 2.5), // hábitos y convivencia
  };
}

function simularMes(perfil, cursos, indiceMes) {
  const nivelMes = perfil.capacidad + perfil.tendencia * indiceMes + normal(0, 0.6);
  const notas = cursos.map(([, , dificultad], i) =>
    entero(nivelMes + dificultad + perfil.fortalezas[i] + normal(0, 1), 0, 20),
  );
  const base = (nivelMes - 8) / 11 + perfil.constancia * 0.08; // 0 a 1 aprox.
  const pct = (minimo, rango, ruido) => entero(minimo + base * rango + normal(0, ruido), 30, 100);
  const rub = () => entero(1.4 + base * 2.6 + normal(0, 0.5), 1, 4);
  return {
    notas,
    asistencia: pct(78, 22, 5),
    puntualidad: pct(65, 32, 8),
    tareas: pct(48, 50, 9),
    lectura: pct(40, 55, 11),
    participacion: rub(),
    respeto: rub(),
    equipo: rub(),
  };
}

/* ---------- Inserción por lotes ---------- */

async function insertarLote(client, tabla, columnas, tipos, filas) {
  const TAM = 4000;
  for (let i = 0; i < filas.length; i += TAM) {
    const parte = filas.slice(i, i + TAM);
    const arreglos = columnas.map((_, c) => parte.map((f) => f[c]));
    const params = tipos.map((t, c) => `$${c + 1}::${t}[]`).join(', ');
    await client.query(`INSERT INTO ${tabla} (${columnas.join(', ')}) SELECT * FROM unnest(${params})`, arreglos);
  }
}

async function main() {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
    await client.query(schema);
    console.log('✓ Tablas creadas');
    await client.query('BEGIN');

    // Usuarios: un tutor por aula y una directora
    const hash = await bcrypt.hash(PASSWORD_DEMO, 10);
    const usuarios = [[1, 'Ana Torres', 'director@impulso.edu.pe', hash, 'DIRECTOR']];
    const tutorDe = new Map();
    for (const [, , , correo, nombre] of AULAS) {
      const id = usuarios.length + 1;
      usuarios.push([id, nombre, `${correo}@impulso.edu.pe`, hash, 'TUTOR']);
      tutorDe.set(correo, id);
    }
    await insertarLote(client, 'usuarios', ['id', 'nombre', 'email', 'password_hash', 'rol'],
      ['int', 'text', 'text', 'text', 'rol_usuario'], usuarios);

    // Cursos
    const cursos = [];
    const cursoIds = { PRIMARIA: [], SECUNDARIA: [] };
    for (const [nivel, lista] of Object.entries(CURSOS)) {
      for (const [nombre, priorizado] of lista) {
        const id = cursos.length + 1;
        cursos.push([id, nombre, nivel, priorizado]);
        cursoIds[nivel].push(id);
      }
    }
    await insertarLote(client, 'cursos', ['id', 'nombre', 'nivel', 'priorizado'],
      ['int', 'text', 'nivel_educativo', 'bool'], cursos);

    // Periodos
    const periodos = MESES.map((mes, i) => [i + 1, ANIO, mes]);
    await insertarLote(client, 'periodos', ['id', 'anio', 'mes'], ['int', 'int', 'int'], periodos);

    // Aulas, estudiantes, registros y notas
    const aulas = [];
    const estudiantes = [];
    const registros = [];
    const notas = [];
    const usados = new Set();

    for (const [i, [nombre, nivel, grado, correo]] of AULAS.entries()) {
      const aulaId = i + 1;
      aulas.push([aulaId, nombre, nivel, grado, tutorDe.get(correo)]);
      const listaCursos = CURSOS[nivel];
      const total = 22 + Math.floor(rnd() * 8); // 22 a 29 estudiantes

      const delAula = [];
      while (delAula.length < total) {
        const nombres = elegir(NOMBRES);
        const apellidos = `${elegir(APELLIDOS)} ${elegir(APELLIDOS)}`;
        const clave = `${nombres} ${apellidos}`;
        if (usados.has(clave)) continue;
        usados.add(clave);
        const id = estudiantes.length + 1;
        estudiantes.push([id, nombres, apellidos, `E${ANIO}${String(id).padStart(4, '0')}`, aulaId]);
        delAula.push(id);
      }

      // Quiénes quedan pendientes en el último mes
      const pendientes = new Set();
      while (pendientes.size < PENDIENTES_ULTIMO_MES) pendientes.add(elegir(delAula));

      for (const estudianteId of delAula) {
        const perfil = crearPerfil(listaCursos);
        for (const [m, [periodoId]] of periodos.entries()) {
          if (m === periodos.length - 1 && pendientes.has(estudianteId)) continue;
          const d = simularMes(perfil, listaCursos, m);
          const registroId = registros.length + 1;
          registros.push([registroId, estudianteId, periodoId, d.asistencia, d.puntualidad, d.tareas, d.lectura,
            d.participacion, d.respeto, d.equipo]);
          d.notas.forEach((nota, c) => notas.push([registroId, cursoIds[nivel][c], nota]));
        }
      }
    }

    await insertarLote(client, 'aulas', ['id', 'nombre', 'nivel', 'grado', 'tutor_id'],
      ['int', 'text', 'nivel_educativo', 'int', 'int'], aulas);
    await insertarLote(client, 'estudiantes', ['id', 'nombres', 'apellidos', 'codigo', 'aula_id'],
      ['int', 'text', 'text', 'text', 'int'], estudiantes);
    await insertarLote(client, 'registros_mensuales',
      ['id', 'estudiante_id', 'periodo_id', 'asistencia_pct', 'puntualidad_pct', 'tareas_pct', 'lectura_pct',
        'conv_participacion', 'conv_respeto', 'conv_equipo'],
      ['int', 'int', 'int', 'int', 'int', 'int', 'int', 'int', 'int', 'int'], registros);
    await insertarLote(client, 'notas', ['registro_id', 'curso_id', 'nota'], ['int', 'int', 'int'], notas);

    // Como insertamos ids a mano, movemos los contadores para que los nuevos registros sigan numerando bien.
    for (const tabla of ['usuarios', 'cursos', 'periodos', 'aulas', 'estudiantes', 'registros_mensuales']) {
      await client.query(`SELECT setval(pg_get_serial_sequence('${tabla}', 'id'), (SELECT max(id) FROM ${tabla}))`);
    }
    await client.query('COMMIT');

    console.log(
      `✓ Datos de prueba: ${usuarios.length} usuarios, ${aulas.length} aulas, ${estudiantes.length} estudiantes, ` +
        `${periodos.length} meses, ${registros.length} registros, ${notas.length} notas`,
    );
    console.log(`\nCuentas de la demo (contraseña: ${PASSWORD_DEMO})`);
    console.log('  tutor.secundaria@impulso.edu.pe  → aula 3.° B de secundaria');
    console.log('  tutor.primaria@impulso.edu.pe    → aula 5.° A de primaria');
    console.log('  director@impulso.edu.pe          → todas las aulas');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('✗ Error:', err.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main();
