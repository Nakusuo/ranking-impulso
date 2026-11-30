// Crea las tablas (borra las anteriores) y carga datos de prueba realistas.
// Uso: npm run db:setup
//
// Simula un colegio con 13 aulas de primaria y secundaria, ~25 estudiantes por aula,
// profesores por curso, 4 pruebas semanales por curso y mes (marzo a noviembre de 2026),
// hábitos y convivencia mensuales, y el historial de beneficios e impulsos.
// Todos los nombres son ficticios.
import { readFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import pg from 'pg';
import { calcularRanking } from '../src/services/indice.js';
import { CATALOGO, cursoMasBajo, proponerMensuales, sugerirMetas } from '../src/services/beneficios.js';
import { dividirEnTramos } from '../src/services/escolar.js';

if (!process.env.DATABASE_URL) {
  console.error('Falta DATABASE_URL (ver .env.example)');
  process.exit(1);
}

const PASSWORD_DEMO = process.env.SEED_PASSWORD || 'Impulso2026';
const COLEGIO = { nombre: 'I.E. Impulso', codigoModular: '0123456', ugel: 'UGEL 03', dominio: 'impulso.edu.pe' };
const ANIO = 2026;
// Tipos de evaluación con su peso. Los datos de prueba usan solo la prueba semanal (id 1).
const TIPOS_EVALUACION = [
  ['Prueba semanal', 40],
  ['Tarea', 20],
  ['Exposición', 15],
  ['Examen bimestral', 25],
];
const BIMESTRES_CERRADOS = 3; // de marzo a setiembre ya están cerrados; noviembre sigue abierto
const MESES = [3, 4, 5, 6, 7, 8, 9, 10, 11]; // año escolar: marzo a noviembre
const SEMANAS = 4;
const SEMANAS_ULTIMO_MES = 3; // en noviembre falta registrar la semana 4 (se hace en vivo en la demo)
const PENDIENTES_ULTIMO_MES = 2; // por aula, sin hábitos y convivencia en noviembre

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

// [nombre, priorizado, dificultad, temas de las pruebas semanales]
const CURSOS = {
  PRIMARIA: [
    ['Comunicación', true, 0, ['Comprensión lectora', 'El cuento', 'Uso de mayúsculas', 'Sinónimos y antónimos', 'Textos instructivos', 'La oración']],
    ['Matemática', true, -0.6, ['Sumas y restas', 'Multiplicación', 'Fracciones', 'Problemas de cantidad', 'Medidas de longitud', 'Figuras geométricas']],
    ['Ciencia y Tecnología', false, -0.2, ['Los seres vivos', 'El cuerpo humano', 'Las plantas', 'El agua', 'La energía', 'El suelo']],
    ['Personal Social', false, 0.3, ['Mi familia', 'Mi comunidad', 'Regiones del Perú', 'Normas de convivencia', 'Historia local', 'Derechos del niño']],
    ['Arte y Cultura', false, 0.9, ['Dibujo libre', 'Colores primarios', 'Danzas del Perú', 'Música y ritmo', 'Modelado', 'Teatro de títeres']],
    ['Educación Física', false, 1.1, ['Coordinación', 'Juegos predeportivos', 'Resistencia', 'Equilibrio', 'Vida saludable', 'Juegos cooperativos']],
  ],
  SECUNDARIA: [
    ['Comunicación', true, 0, ['Comprensión lectora', 'Textos argumentativos', 'Ortografía y tildes', 'Producción de textos', 'Literatura peruana', 'Signos de puntuación']],
    ['Matemática', true, -0.9, ['Ecuaciones lineales', 'Proporcionalidad', 'Geometría', 'Estadística', 'Funciones', 'Sistemas de ecuaciones']],
    ['Ciencia y Tecnología', true, -0.5, ['La célula', 'Materia y energía', 'Ecosistemas', 'Reacciones químicas', 'Fuerza y movimiento', 'Genética']],
    ['Inglés', true, -0.4, ['Present simple', 'Past simple', 'Reading comprehension', 'Vocabulary: daily routines', 'Future with going to', 'Listening practice']],
    ['Ciencias Sociales', false, 0.2, ['Culturas preincas', 'El Tahuantinsuyo', 'Geografía del Perú', 'La Independencia', 'Economía y recursos', 'Mapas y espacio']],
    ['Desarrollo Personal, Ciudadanía y Cívica', false, 0.6, ['Identidad y autoestima', 'Derechos humanos', 'Convivencia democrática', 'Ética y valores', 'Participación ciudadana', 'Interculturalidad']],
    ['Educación para el Trabajo', false, 0.7, ['Emprendimiento', 'Plan de negocio', 'Ofimática', 'Diseño de productos', 'Costos y precios', 'Trabajo en equipo']],
    ['Educación Física', false, 1.2, ['Resistencia aeróbica', 'Vóley', 'Fútbol', 'Atletismo', 'Vida saludable', 'Básquet']],
  ],
};

// Profesores de secundaria: uno por curso, dicta en todas las aulas de secundaria.
// En primaria el tutor dicta todos los cursos de su aula.
const DOCENTES_SECUNDARIA = [
  ['Comunicación', 'docente.comunicacion', 'Rosa Valverde'],
  ['Matemática', 'docente.matematica', 'Julio Ramírez'],
  ['Ciencia y Tecnología', 'docente.ciencias', 'Karina Huerta'],
  ['Inglés', 'docente.ingles', 'Paul Medina'],
  ['Ciencias Sociales', 'docente.sociales', 'Ernesto Lazo'],
  ['Desarrollo Personal, Ciudadanía y Cívica', 'docente.dpcc', 'Lucía Pastor'],
  ['Educación para el Trabajo', 'docente.ept', 'Ricardo Soto'],
  ['Educación Física', 'docente.efisica', 'Miguel Aranda'],
];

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
  const capacidad = limitar(normal(14, 2.3), 8, 19); // nivel típico en marzo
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

function nivelDelMes(perfil, indiceMes) {
  return perfil.capacidad + perfil.tendencia * indiceMes + normal(0, 0.6);
}

function habitosDelMes(nivelMes, perfil) {
  const base = (nivelMes - 8) / 11 + perfil.constancia * 0.08; // 0 a 1 aprox.
  const pct = (minimo, rango, ruido) => entero(minimo + base * rango + normal(0, ruido), 30, 100);
  const rub = () => entero(1.4 + base * 2.6 + normal(0, 0.5), 1, 4);
  return {
    asistencia_pct: pct(78, 22, 5),
    puntualidad_pct: pct(65, 32, 8),
    tareas_pct: pct(48, 50, 9),
    lectura_pct: pct(40, 55, 11),
    conv_participacion: rub(),
    conv_respeto: rub(),
    conv_equipo: rub(),
  };
}

const fechaDePrueba = (mes, semana) =>
  `${ANIO}-${String(mes).padStart(2, '0')}-${String(Math.min(6 + (semana - 1) * 7, 28)).padStart(2, '0')}`;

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

    const hash = await bcrypt.hash(PASSWORD_DEMO, 10); // misma contraseña de prueba para todos
    const usuarios = [];
    const nuevoUsuario = (nombre, email, rol) => {
      const id = usuarios.length + 1;
      usuarios.push([id, nombre, email, hash, rol]);
      return id;
    };
    nuevoUsuario('Ana Torres', 'director@impulso.edu.pe', 'DIRECTOR');
    // Los tutores son docentes con un aula a cargo
    const tutorDe = new Map(AULAS.map(([, , , correo, nombre]) => [correo, nuevoUsuario(nombre, `${correo}@impulso.edu.pe`, 'DOCENTE')]));
    const docenteDe = new Map(DOCENTES_SECUNDARIA.map(([curso, correo, nombre]) => [curso, nuevoUsuario(nombre, `${correo}@impulso.edu.pe`, 'DOCENTE')]));

    // Cursos
    const cursos = [];
    const cursosNivel = { PRIMARIA: [], SECUNDARIA: [] };
    for (const [nivel, lista] of Object.entries(CURSOS)) {
      for (const [nombre, priorizado, dificultad, temas] of lista) {
        const id = cursos.length + 1;
        cursos.push([id, nombre, nivel, priorizado]);
        cursosNivel[nivel].push({ id, nombre, priorizado, dificultad, temas });
      }
    }

    const ANIO_ID = 1;
    const periodos = MESES.map((mes, i) => ({ id: i + 1, anio: ANIO, mes }));
    const ultimo = periodos.at(-1);

    const aulas = [];
    const asignaciones = [];
    const estudiantes = [];
    const matriculas = [];
    // DNI ficticio fijo por estudiante (no usa el azar, así los demás datos no cambian)
    const dniDe = (id) => String(71000000 + id * 37);
    const pruebas = [];
    const notasPrueba = [];
    const registros = [];
    const decisiones = [];
    const metas = [];
    const usados = new Set();
    const fotos = []; // cierre mensual: ranking de cada aula en los meses ya terminados (marzo a octubre)
    const meses3B = new Map(); // periodoId → { resultado, datos } de 3.° B, para las mentorías de la demo
    let demoSecundaria = null;
    let demoPrimaria = null;

    for (const [ia, [nombreAula, nivel, grado, correoTutor]] of AULAS.entries()) {
      const aula = { id: ia + 1, nivel, grado };
      const tutorId = tutorDe.get(correoTutor);
      const seccion = nombreAula.split(' ').at(-1); // "3.° B" → "B"
      aulas.push([aula.id, ANIO_ID, nivel, grado, seccion, tutorId]);
      const listaCursos = cursosNivel[nivel];
      for (const c of listaCursos) {
        asignaciones.push([nivel === 'PRIMARIA' ? tutorId : docenteDe.get(c.nombre), aula.id, c.id]);
      }

      // Estudiantes del aula
      const delAula = [];
      const total = 22 + Math.floor(rnd() * 8);
      while (delAula.length < total) {
        const nombres = elegir(NOMBRES);
        const apellidos = `${elegir(APELLIDOS)} ${elegir(APELLIDOS)}`;
        if (usados.has(`${nombres} ${apellidos}`)) continue;
        usados.add(`${nombres} ${apellidos}`);
        const id = estudiantes.length + 1;
        const codigo = `E${ANIO}${String(id).padStart(4, '0')}`;
        const usuarioId = nuevoUsuario(`${nombres} ${apellidos}`, `${codigo.toLowerCase()}@alumnos.impulso.edu.pe`, 'ESTUDIANTE');
        estudiantes.push([id, nombres, apellidos, codigo, dniDe(id), usuarioId]);
        matriculas.push([id, aula.id, ANIO_ID]);
        delAula.push({ id, nombres, apellidos, codigo, usuarioId, perfil: crearPerfil(listaCursos) });
      }
      const pendientes = new Set();
      while (pendientes.size < PENDIENTES_ULTIMO_MES) pendientes.add(elegir(delAula).id);

      // Mes a mes: pruebas semanales, hábitos, y luego ranking para el historial de beneficios
      const datosPorMes = [];
      for (const [m, periodo] of periodos.entries()) {
        const esUltimo = periodo.id === ultimo.id;
        const semanas = esUltimo ? SEMANAS_ULTIMO_MES : SEMANAS;
        const niveles = new Map(delAula.map((e) => [e.id, nivelDelMes(e.perfil, m)]));
        const sumas = new Map(); // "est-curso" → [suma, cantidad]

        for (const [ic, c] of listaCursos.entries()) {
          for (let s = 1; s <= semanas; s++) {
            const pruebaId = pruebas.length + 1;
            const tema = c.temas[(m * SEMANAS + s - 1) % c.temas.length];
            pruebas.push([pruebaId, aula.id, c.id, periodo.id, 1, s, fechaDePrueba(periodo.mes, s), tema,
              nivel === 'PRIMARIA' ? tutorId : docenteDe.get(c.nombre)]);
            for (const e of delAula) {
              if (rnd() < 0.02) continue; // faltó a la prueba
              const nota = entero(niveles.get(e.id) + c.dificultad + e.perfil.fortalezas[ic] + normal(0, 1.3), 0, 20);
              notasPrueba.push([pruebaId, e.id, nota]);
              const k = `${e.id}-${c.id}`;
              const acc = sumas.get(k) ?? [0, 0];
              sumas.set(k, [acc[0] + nota, acc[1] + 1]);
            }
          }
        }

        const datos = delAula.map((e) => {
          const notas = listaCursos
            .filter((c) => sumas.has(`${e.id}-${c.id}`))
            .map((c) => {
              const [suma, n] = sumas.get(`${e.id}-${c.id}`);
              return { cursoId: c.id, curso: c.nombre, priorizado: c.priorizado, nota: suma / n };
            });
          let registro = null;
          if (!(esUltimo && pendientes.has(e.id))) {
            registro = { id: registros.length + 1, ...habitosDelMes(niveles.get(e.id), e.perfil) };
            registros.push([registro.id, e.id, periodo.id, registro.asistencia_pct, registro.puntualidad_pct,
              registro.tareas_pct, registro.lectura_pct, registro.conv_participacion, registro.conv_respeto, registro.conv_equipo]);
          }
          return { id: e.id, nombres: e.nombres, apellidos: e.apellidos, codigo: e.codigo, registro, notas };
        });
        datos.forEach((d, i) => (d.notasAnteriores = datosPorMes[m - 1]?.[i].notas ?? []));
        datosPorMes.push(datos);

        // Historial: beneficios e impulsos decididos por el tutor en los meses pasados
        const resultado = calcularRanking(datos, nivel);
        if (!esUltimo) fotos.push([aula.id, periodo.id, JSON.stringify(resultado), `${ANIO}-${String(periodo.mes + 1).padStart(2, '0')}-01 00:15:00-05`]);
        if (nombreAula === '3.° B' && nivel === 'SECUNDARIA') meses3B.set(periodo.id, { resultado, datos });
        const propuestas = proponerMensuales(resultado, datos, aula);
        const enImpulso = resultado.ranking.filter((e) => e.zona === 'IMPULSO');
        if (!esUltimo) {
          for (const p of propuestas) {
            const descartar = (p.codigo === 'MENTOR_PAR' || p.codigo === 'ACOMPANAMIENTO_MENTOR') && rnd() < 0.25;
            decisiones.push([p.estudianteId, p.codigo, periodo.id, descartar ? 'DESCARTADO' : 'APROBADO', p.motivo, tutorId]);
          }
          for (const e of enImpulso) {
            const sugeridas = sugerirMetas(datos.find((d) => d.id === e.id), periodo).slice(0, 2);
            for (const texto of sugeridas) {
              const estado = rnd() < 0.3 + Math.max(0, delAula.find((x) => x.id === e.id).perfil.tendencia) ? 'LOGRADA' : 'NO_LOGRADA';
              metas.push([e.id, periodo.id, texto, estado, tutorId]);
            }
          }
        } else {
          // Noviembre: el tutor ya aprobó el plan de apoyo y puso impulsos a la mitad de la Zona Impulso
          enImpulso.forEach((e, i) => {
            if (i % 2 !== 0) return;
            const plan = propuestas.find((p) => p.estudianteId === e.id && p.codigo === 'PLAN_APOYO');
            if (plan) decisiones.push([e.id, 'PLAN_APOYO', periodo.id, 'APROBADO', plan.motivo, tutorId]);
            for (const texto of sugerirMetas(datos.find((d) => d.id === e.id), periodo).slice(0, 2)) {
              metas.push([e.id, periodo.id, texto, 'EN_CURSO', tutorId]);
            }
          });
          // Cuentas de demostración de estudiantes
          if (nombreAula === '3.° B' && nivel === 'SECUNDARIA') {
            // La que más viene mejorando en el año entre quienes ya tienen impulsos este mes
            const tendencia = (id) => delAula.find((x) => x.id === id).perfil.tendencia;
            const conMetas = enImpulso.filter((_, i) => i % 2 === 0).sort((a, b) => tendencia(b.id) - tendencia(a.id));
            demoSecundaria = conMetas[0]?.id ?? null;
          }
          if (nombreAula === '5.° A' && nivel === 'PRIMARIA') {
            demoPrimaria = resultado.top5[0]?.id ?? null;
          }
        }
      }
    }

    // Correos fáciles para las cuentas de demostración
    for (const [estId, email] of [[demoSecundaria, 'estudiante.secundaria@impulso.edu.pe'], [demoPrimaria, 'estudiante.primaria@impulso.edu.pe']]) {
      const est = estudiantes.find((e) => e[0] === estId);
      if (est) usuarios[est[5] - 1][2] = email;
    }

    // Familias: un apoderado por estudiante (DNI ficticio 40000000 + id). Sin usar el azar, así lo demás no cambia.
    // La familia de demostración tiene dos hijos: la estudiante de 3.° B y, como hermano, el de 5.° A de primaria.
    const delId = (id) => estudiantes.find((e) => e[0] === id);
    const hija = delId(demoSecundaria);
    const hermano = delId(demoPrimaria);
    if (hija && hermano) {
      hermano[2] = hija[2]; // mismos apellidos
      usuarios[hermano[5] - 1][1] = `${hermano[1]} ${hermano[2]}`;
    }
    const ADULTOS = { Madre: ['Rosa', 'María', 'Julia', 'Carmen', 'Elena', 'Luz', 'Gloria', 'Norma'], Padre: ['Juan', 'Carlos', 'José', 'Luis', 'Pedro', 'Víctor', 'Jorge', 'Miguel'] };
    const apoderados = [];
    const vinculos = [];
    let siguienteUsuario = usuarios.length + 1;
    for (const e of estudiantes) {
      if (hermano && e[0] === hermano[0]) continue; // lo vincula la familia de su hermana
      const parentesco = e[0] % 3 === 0 ? 'Padre' : 'Madre';
      const [paterno, materno] = e[2].split(' ');
      const apellidos = parentesco === 'Padre' ? `${paterno} ${APELLIDOS[(e[0] * 11) % APELLIDOS.length]}` : `${materno} ${APELLIDOS[(e[0] * 13) % APELLIDOS.length]}`;
      const id = siguienteUsuario++;
      const esDemo = e[0] === demoSecundaria;
      apoderados.push([id, `${ADULTOS[parentesco][e[0] % 8]} ${apellidos}`, esDemo ? 'familia@impulso.edu.pe' : null, String(40000000 + e[0]), hash, 'APODERADO']);
      vinculos.push([id, e[0], parentesco]);
      if (esDemo && hermano) vinculos.push([id, hermano[0], parentesco]);
    }

    // Subdirección de primaria (Parte 4): va después de los apoderados para no mover los ids de nadie
    const subdireccionId = siguienteUsuario++;

    // Notas atrasadas para el panel de la dirección (sin usar el azar, así lo demás no cambia):
    // el tutor de 2.° A de primaria no registró Arte ni Educación Física en noviembre, y el profesor
    // de Inglés no registró la semana 3 de noviembre en 4.° A y 5.° A de secundaria.
    const idCurso = (nivel, nombre) => cursos.find((c) => c[1] === nombre && c[2] === nivel)[0];
    const idAula = (nivel, grado, seccion) => aulas.find((a) => a[2] === nivel && a[3] === grado && a[4] === seccion)[0];
    const omitir = new Set(
      pruebas
        .filter(([, aulaId, cursoId, periodoId, , semana]) =>
          periodoId === ultimo.id &&
          ((aulaId === idAula('PRIMARIA', 2, 'A') && [idCurso('PRIMARIA', 'Arte y Cultura'), idCurso('PRIMARIA', 'Educación Física')].includes(cursoId)) ||
            (semana === 3 && cursoId === idCurso('SECUNDARIA', 'Inglés') && [idAula('SECUNDARIA', 4, 'A'), idAula('SECUNDARIA', 5, 'A')].includes(aulaId))))
        .map((p) => p[0]),
    );
    const pruebasFinal = pruebas.filter((p) => !omitir.has(p[0]));
    const notasFinal = notasPrueba.filter((n) => !omitir.has(n[0]));

    // Auditoría: las notas de noviembre quedan registradas por quien las puso, el día de la evaluación
    const datosPrueba = new Map(pruebasFinal.map((p) => [p[0], p]));
    const auditoria = notasFinal
      .filter((n) => datosPrueba.get(n[0])[3] === ultimo.id)
      .map(([pruebaId, estudianteId, nota]) => {
        const [, aulaId, cursoId, , , , fecha, tema, autor] = datosPrueba.get(pruebaId);
        return [pruebaId, aulaId, cursoId, estudianteId, fecha, tema, nota, 'REGISTRO', autor, `${fecha} 18:00:00-05`];
      });
    auditoria.sort((a, b) => a[4].localeCompare(b[4]) || a[0] - b[0]); // en orden de fecha, como se habrían registrado

    await client.query(
      'INSERT INTO colegio (nombre, codigo_modular, ugel, dominio_correo) VALUES ($1, $2, $3, $4)',
      [COLEGIO.nombre, COLEGIO.codigoModular, COLEGIO.ugel, COLEGIO.dominio],
    );
    await client.query(
      "INSERT INTO anios_escolares (id, anio, mes_inicio, mes_fin, tipo_tramo, estado) VALUES ($1, $2, $3, $4, 'BIMESTRE', 'ACTIVO')",
      [ANIO_ID, ANIO, MESES[0], MESES.at(-1)],
    );
    for (const t of dividirEnTramos(MESES[0], MESES.at(-1), 'BIMESTRE')) {
      const cerrado = t.numero <= BIMESTRES_CERRADOS;
      await client.query(
        'INSERT INTO tramos (anio_id, numero, mes_inicio, mes_fin, cerrado, cerrado_en, cerrado_por) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [ANIO_ID, t.numero, t.mesInicio, t.mesFin, cerrado, cerrado ? `${ANIO}-${String(t.mesFin + 1).padStart(2, '0')}-03` : null, null],
      );
    }
    for (const [i, [nombre, peso]] of TIPOS_EVALUACION.entries()) {
      await client.query('INSERT INTO tipos_evaluacion (id, nombre, peso, orden) VALUES ($1, $2, $3, $4)', [i + 1, nombre, peso, i]);
    }
    await insertarLote(client, 'usuarios', ['id', 'nombre', 'email', 'password_hash', 'rol'],
      ['int', 'text', 'text', 'text', 'rol_usuario'], usuarios);
    await client.query('UPDATE tramos SET cerrado_por = 1 WHERE cerrado'); // los cerró la directora
    await insertarLote(client, 'cursos', ['id', 'nombre', 'nivel', 'priorizado'], ['int', 'text', 'nivel_educativo', 'bool'], cursos);
    await insertarLote(client, 'periodos', ['id', 'anio_id', 'anio', 'mes'], ['int', 'int', 'int', 'int'],
      periodos.map((p) => [p.id, ANIO_ID, p.anio, p.mes]));
    await insertarLote(client, 'aulas', ['id', 'anio_id', 'nivel', 'grado', 'seccion', 'tutor_id'],
      ['int', 'int', 'nivel_educativo', 'int', 'text', 'int'], aulas);
    await insertarLote(client, 'asignaciones', ['docente_id', 'aula_id', 'curso_id'], ['int', 'int', 'int'], asignaciones);
    await insertarLote(client, 'estudiantes', ['id', 'nombres', 'apellidos', 'codigo', 'dni', 'usuario_id'],
      ['int', 'text', 'text', 'text', 'text', 'int'], estudiantes);
    await insertarLote(client, 'matriculas', ['estudiante_id', 'aula_id', 'anio_id'], ['int', 'int', 'int'], matriculas);
    await insertarLote(client, 'usuarios', ['id', 'nombre', 'email', 'dni', 'password_hash', 'rol'],
      ['int', 'text', 'text', 'text', 'text', 'rol_usuario'], apoderados);
    await insertarLote(client, 'vinculos_familia', ['apoderado_id', 'estudiante_id', 'parentesco'], ['int', 'int', 'text'], vinculos);
    await client.query(
      `INSERT INTO usuarios (id, nombre, email, password_hash, rol, nivel) VALUES ($1, 'Teresa Gamarra', 'subdireccion.primaria@impulso.edu.pe', $2, 'SUBDIRECTOR', 'PRIMARIA')`,
      [subdireccionId, hash],
    );
    // Mensajes de la tutora de 3.° B: uno para toda el aula y uno para la familia de demostración
    const tutora3B = tutorDe.get('tutor.secundaria');
    const aula3B = aulas.find((a) => a[2] === 'SECUNDARIA' && a[3] === 3 && a[4] === 'B')[0];
    await client.query(
      `INSERT INTO mensajes (aula_id, estudiante_id, autor_id, asunto, cuerpo, creado_en) VALUES
       ($1, NULL, $2, 'Reunión de padres del cuarto bimestre',
        'Estimadas familias: el viernes 4 de diciembre a las 6 p. m. tendremos la reunión de cierre del año en el aula. Revisaremos la libreta del cuarto bimestre y los beneficios del mes. Los esperamos.', '2026-11-25 18:30-05'),
       ($1, $3, $2, 'Plan de apoyo de noviembre',
        'Buenas tardes. Este mes acordamos con su hija dos metas cortas: subir Comunicación y entregar todas las tareas. En el portal puede ver cómo va y qué hacer en casa. Cualquier duda, me escribe por la agenda.', '2026-11-20 16:00-05')`,
      [aula3B, tutora3B, demoSecundaria],
    );
    await insertarLote(client, 'pruebas', ['id', 'aula_id', 'curso_id', 'periodo_id', 'tipo_id', 'semana', 'fecha', 'tema', 'creado_por'],
      ['int', 'int', 'int', 'int', 'int', 'int', 'date', 'text', 'int'], pruebasFinal);
    await insertarLote(client, 'notas_prueba', ['prueba_id', 'estudiante_id', 'nota'], ['int', 'int', 'int'], notasFinal);
    await insertarLote(client, 'auditoria_notas',
      ['prueba_id', 'aula_id', 'curso_id', 'estudiante_id', 'fecha_evaluacion', 'tema', 'nota_nueva', 'origen', 'usuario_id', 'creado_en'],
      ['int', 'int', 'int', 'int', 'date', 'text', 'int', 'origen_cambio_nota', 'int', 'timestamptz'], auditoria);

    // Observaciones de los profesores de 3.° B para su tutora (una ya leída)
    const delAula3B = matriculas.filter((m) => m[1] === aula3B).map((m) => m[0]);
    const otros3B = delAula3B.filter((id) => id !== demoSecundaria);
    const docente = (curso) => docenteDe.get(curso);
    await client.query(
      `INSERT INTO observaciones (estudiante_id, aula_id, curso_id, autor_id, tipo, texto, creado_en, leida_en, leida_por) VALUES
       ($1, $2, $3, $4, 'ACADEMICA', 'Le cuesta plantear las ecuaciones a partir del problema escrito. Le dejé ejercicios de práctica; sería bueno que en la tutoría le pregunten cómo le va con ellos.', '2026-11-24 13:10-05', NULL, NULL),
       ($5, $2, $6, $7, 'POSITIVA', 'Muy buena participación en el speaking de esta semana: ayudó a sus compañeros de grupo a preparar el diálogo.', '2026-11-19 11:40-05', '2026-11-20 08:05-05', $10),
       ($8, $2, $9, $11, 'CONDUCTA', 'Llegó tarde a tres clases seguidas y no trae el cuaderno. Ya lo conversamos en clase; conviene avisar a la familia.', '2026-11-26 10:20-05', NULL, NULL)`,
      [demoSecundaria, aula3B, idCurso('SECUNDARIA', 'Matemática'), docente('Matemática'), otros3B[0], idCurso('SECUNDARIA', 'Inglés'),
        docente('Inglés'), otros3B[4], idCurso('SECUNDARIA', 'Comunicación'), tutora3B, docente('Comunicación')],
    );
    await insertarLote(client, 'registros_mensuales',
      ['id', 'estudiante_id', 'periodo_id', 'asistencia_pct', 'puntualidad_pct', 'tareas_pct', 'lectura_pct',
        'conv_participacion', 'conv_respeto', 'conv_equipo'],
      ['int', 'int', 'int', 'int', 'int', 'int', 'int', 'int', 'int', 'int'], registros);
    await insertarLote(client, 'beneficios', ['codigo', 'nombre', 'descripcion', 'tipo', 'anual'],
      ['text', 'text', 'text', 'tipo_beneficio', 'bool'], CATALOGO.map((b) => [b.codigo, b.nombre, b.descripcion, b.tipo, b.anual]));
    await insertarLote(client, 'decisiones_beneficio', ['estudiante_id', 'beneficio_codigo', 'periodo_id', 'estado', 'motivo', 'decidido_por'],
      ['int', 'text', 'int', 'estado_decision', 'text', 'int'], decisiones);
    await insertarLote(client, 'metas', ['estudiante_id', 'periodo_id', 'descripcion', 'estado', 'creada_por'],
      ['int', 'int', 'text', 'estado_meta', 'int'], metas);

    // Cierre mensual: de marzo a octubre ya se guardó la foto del ranking (noviembre sigue en curso)
    await insertarLote(client, 'cierres_mes', ['aula_id', 'periodo_id', 'resultado', 'cerrado_en'], ['int', 'int', 'jsonb', 'timestamptz'], fotos);

    // Mentoría par en 3.° B: Fernanda con una compañera del Top 5 (al día), otra pareja sin sesión hace semanas,
    // y una ya terminada de alguien que salió de la Zona Impulso
    const nov3B = meses3B.get(ultimo.id);
    const top3B = nov3B.resultado.top5;
    const impulsoNov = nov3B.resultado.ranking.filter((e) => e.zona === 'IMPULSO').map((e) => e.id);
    const otroImpulso = impulsoNov.find((id) => id !== demoSecundaria);
    // Alguien que estuvo en la Zona Impulso entre julio y setiembre y ya no lo está en noviembre
    const salio = [9, 8, 7]
      .flatMap((mes) => meses3B.get(periodos.find((p) => p.mes === mes).id).resultado.ranking)
      .find((e) => e.zona === 'IMPULSO' && !impulsoNov.includes(e.id) && !top3B.some((t) => t.id === e.id))?.id;
    const masBajo = (id) => cursoMasBajo(nov3B.datos.find((d) => d.id === id).notas);
    const parejas = [
      { mentor: top3B[0].id, mentoreado: demoSecundaria, curso: idCurso('SECUNDARIA', 'Comunicación'),
        objetivo: 'Mejorar la comprensión lectora y la redacción en Comunicación', inicio: '2026-11-09', estado: 'ACTIVA', fin: null,
        sesiones: [['2026-11-12', 'Ideas principales de un texto', true, 'REGULAR'], ['2026-11-19', 'Resumen de un texto argumentativo', true, 'BIEN'],
          ['2026-11-26', 'Revisión de su borrador', true, 'BIEN']] },
      { mentor: top3B[1].id, mentoreado: otroImpulso, curso: masBajo(otroImpulso)?.cursoId ?? null,
        objetivo: `Repasar ${masBajo(otroImpulso)?.curso ?? 'los cursos más bajos'} antes de cada prueba`, inicio: '2026-10-15', estado: 'ACTIVA', fin: null,
        sesiones: [['2026-10-15', 'Repaso de la prueba de la semana', true, 'BIEN'], ['2026-10-22', 'Ejercicios del cuaderno', true, 'REGULAR'],
          ['2026-10-29', 'Repaso de la prueba de la semana', false, null], ['2026-11-05', 'Ejercicios del cuaderno', true, 'DIFICIL']] },
      { mentor: top3B[2].id, mentoreado: salio, curso: idCurso('SECUNDARIA', 'Matemática'),
        objetivo: 'Salir de la Zona Impulso con mejores notas en Matemática', inicio: '2026-08-20', estado: 'TERMINADA', fin: '2026-10-08',
        sesiones: ['2026-08-20', '2026-08-27', '2026-09-03', '2026-09-10', '2026-09-17', '2026-09-24', '2026-10-01'].map((f, i) => [f, i % 2 ? 'Ejercicios de proporcionalidad' : 'Repaso de la prueba de la semana', true, i < 3 ? 'REGULAR' : 'BIEN']) },
    ].filter((p) => p.mentoreado);
    for (const p of parejas) {
      const { rows } = await client.query(
        `INSERT INTO mentorias (aula_id, mentor_id, mentoreado_id, curso_id, objetivo, estado, inicio, fin, creada_por, creada_en)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $7::date) RETURNING id`,
        [aula3B, p.mentor, p.mentoreado, p.curso, p.objetivo, p.estado, p.inicio, p.fin, tutora3B],
      );
      for (const [fecha, tema, asistio, avance] of p.sesiones) {
        await client.query(
          `INSERT INTO sesiones_mentoria (mentoria_id, fecha, tema, asistio, avance, registrada_por, creada_en) VALUES ($1, $2, $3, $4, $5, $6, $2::date + time '16:00')`,
          [rows[0].id, fecha, tema, asistio, avance, tutora3B],
        );
      }
    }

    // Dos pedidos de contraseña nueva: un profesor (lo atiende la dirección) y un apoderado de 3.° B (también la tutora)
    const apoderadoDe = (estId) => vinculos.find((v) => v[1] === estId)[0];
    await client.query(
      `INSERT INTO solicitudes_clave (usuario_id, creada_en) VALUES ($1, '2026-11-27 19:40-05'), ($2, '2026-11-28 08:15-05')`,
      [docenteDe.get('Educación para el Trabajo'), apoderadoDe(otros3B[1])],
    );

    // Como insertamos ids a mano, movemos los contadores para que los nuevos registros sigan numerando bien.
    for (const tabla of ['usuarios', 'tipos_evaluacion', 'anios_escolares', 'cursos', 'periodos', 'aulas', 'estudiantes', 'pruebas', 'registros_mensuales']) {
      await client.query(`SELECT setval(pg_get_serial_sequence('${tabla}', 'id'), (SELECT max(id) FROM ${tabla}))`);
    }
    await client.query('COMMIT');

    console.log(
      `✓ ${usuarios.length} usuarios, ${aulas.length} aulas, ${estudiantes.length} estudiantes, ${periodos.length} meses\n` +
        `✓ ${pruebasFinal.length} pruebas semanales con ${notasFinal.length} notas, ${registros.length} registros de hábitos\n` +
        `✓ ${auditoria.length} cambios de notas en la auditoría (noviembre)\n` +
        `✓ ${decisiones.length} decisiones de beneficios y ${metas.length} impulsos (metas)\n` +
        `✓ ${apoderados.length} apoderados vinculados a ${vinculos.length} estudiantes`,
    );
    console.log(`\nCuentas de la demo (contraseña: ${PASSWORD_DEMO})`);
    console.log('  director@impulso.edu.pe              → todas las aulas');
    console.log('  subdireccion.primaria@impulso.edu.pe → solo las aulas de primaria');
    console.log('  tutor.secundaria@impulso.edu.pe      → tutora de 3.° B de secundaria');
    console.log('  tutor.primaria@impulso.edu.pe        → tutor de 5.° A de primaria (también dicta sus cursos)');
    console.log('  docente.matematica@impulso.edu.pe    → profesor de Matemática de secundaria');
    console.log('  estudiante.secundaria@impulso.edu.pe → estudiante de 3.° B en Zona Impulso');
    console.log('  estudiante.primaria@impulso.edu.pe   → estudiante de 5.° A en Zona Destacada');
    console.log(`  familia@impulso.edu.pe o DNI ${40000000 + demoSecundaria} → apoderada de esos dos hermanos`);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('✗ Error:', err.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main();
