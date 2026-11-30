import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import './presentacion.css';

// Presentación del producto, pública en /presentacion (no pide iniciar sesión).
// Clic o flecha derecha: avanza (algunas diapositivas revelan su contenido paso a paso). Flecha izquierda: retrocede.
// F: pantalla completa. Cada diapositiva tiene su enlace: /presentacion#4.
// Para la exposición, completa aquí el equipo y el curso:
const EQUIPO = '[Integrantes del equipo]';
const CURSO = '[Curso y fecha de la exposición]';

const IMG = (nombre) => `/presentacion/${nombre}.png`;
const visible = (si) => `p-paso ${si ? '' : 'oculto'}`;

/* ---------- 1. Portada ---------- */
function Portada() {
  return (
    <>
      <img className="p-captura-portada" src={IMG('ranking')} alt="Pantalla del ranking de un aula en Ranking Impulso" />
      <p className="p-eyebrow p-entra">Portal escolar para colegios del Perú</p>
      <div className="p-cabecera" style={{ width: 700, marginTop: 'auto' }}>
        <h1 className="p-h1 p-entra" style={{ '--i': 1 }}>
          Ranking Impulso
        </h1>
        <p className="p-lead p-entra" style={{ '--i': 2, fontSize: 36 }}>
          Avisa a tiempo quién necesita apoyo y reconoce a quien avanza.
        </p>
      </div>
      <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', width: 700 }}>
        <p className="p-chico">
          {EQUIPO}. {CURSO}
        </p>
      </div>
      <div className="p-pista" style={{ position: 'absolute', right: 128, bottom: 96 }}>
        <p className="p-chico">Haz clic o usa las flechas para avanzar</p>
      </div>
    </>
  );
}

/* ---------- 2. El problema ---------- */
function Problema({ paso }) {
  const [conRanking, setConRanking] = useState(false);
  const semanas = Array.from({ length: 9 }, (_, i) => i + 1);
  const clase = (n) => {
    if (n === 2 && paso >= 1) return 'marca';
    if (n === 3 && conRanking) return 'alerta';
    if (n === 9 && paso >= 2 && !conRanking) return 'libreta';
    return '';
  };
  const texto = (n) => {
    if (n === 2 && paso >= 1) return 'Empieza a bajar';
    if (n === 3 && conRanking) return 'Alerta al tutor';
    if (n === 9 && paso >= 2 && !conRanking) return 'Llega la libreta';
    return null;
  };
  return (
    <>
      <div className="p-cabecera">
        <p className="p-eyebrow">El problema</p>
        <h2 className="p-h2">
          Las notas llegan, pero <span className="p-acento">el apoyo llega tarde</span>
        </h2>
      </div>
      <div>
        <div className="p-semanas p-entra">
          {semanas.map((n) => (
            <p key={n} className={`p-semana ${clase(n)}`}>
              Semana {n}
              {texto(n) && (
                <>
                  <br />
                  {texto(n)}
                </>
              )}
            </p>
          ))}
          {paso >= 2 && (
            <p
              key={conRanking ? 'con' : 'sin'}
              className={`p-brecha ${conRanking ? 'buena' : ''}`}
              style={{ gridColumn: conRanking ? '2 / 4' : '2 / 10' }}
            >
              {conRanking ? 'Se actúa en días' : 'Semanas en las que nadie lo ve completo'}
            </p>
          )}
        </div>
        <div className={visible(paso >= 2)} style={{ marginTop: 32 }}>
          <button type="button" className="p-boton" aria-pressed={conRanking} onClick={() => setConRanking((v) => !v)}>
            {conRanking ? 'Ver cómo es hoy' : '¿Y con Ranking Impulso?'}
          </button>
        </div>
      </div>
      <div className={`p-tres ${visible(paso >= 3)}`}>
        <div className="p-col-linea">
          <h3 className="p-h3">Se ve tarde</h3>
          <p className="p-texto">La libreta llega al final del bimestre, cuando el estudiante ya acumuló semanas sin ayuda.</p>
        </div>
        <div className="p-col-linea">
          <h3 className="p-h3">Se ve por partes</h3>
          <p className="p-texto">Cada profesor conoce su curso. Nadie junta notas, asistencia, tareas y convivencia.</p>
        </div>
        <div className="p-col-linea">
          <h3 className="p-h3">La familia se entera al final</h3>
          <p className="p-texto">No sabe cómo va su hijo mes a mes ni qué hacer en casa para ayudarlo.</p>
        </div>
      </div>
    </>
  );
}

/* ---------- 3. La idea ---------- */
function Idea({ paso }) {
  return (
    <>
      <div className="p-cabecera">
        <p className="p-eyebrow">La idea</p>
        <h2 className="p-h2">
          Medir cada mes, <span className="p-acento">actuar a tiempo</span> y reconocer el esfuerzo
        </h2>
      </div>
      <div className="p-diagrama">
        <div className="p-pilas">
          {['Notas de los cursos', 'Hábitos del mes', 'Convivencia'].map((t, i) => (
            <p key={t} className="p-pildora p-entra" style={{ '--i': i }}>
              {t}
            </p>
          ))}
        </div>
        <div className={`p-flecha ${visible(paso >= 1)}`} aria-hidden />
        <div className={`p-nucleo ${visible(paso >= 1)}`}>
          <p className="p-h3">Índice Impulso</p>
          <p className="p-texto">Un número de 0 a 100 para cada estudiante, cada mes.</p>
        </div>
        <div className={`p-flecha ${visible(paso >= 2)}`} aria-hidden />
        <div className={`p-pilas ${visible(paso >= 2)}`}>
          {[
            ['destacada', 'Zona Destacada'],
            ['avance', 'Zona Avance'],
            ['impulso', 'Zona Impulso'],
          ].map(([z, t]) => (
            <p key={z} className="p-pildora">
              <span className={`p-punto ${z}`} aria-hidden />
              {t}
            </p>
          ))}
        </div>
      </div>
      <p className={`p-lead ${visible(paso >= 2)}`}>
        El ranking no es para exponer a nadie: sirve para decidir qué apoyo necesita cada estudiante.
      </p>
    </>
  );
}

/* ---------- 4. Qué mide el índice ---------- */
const PESOS = {
  SECUNDARIA: { Rendimiento: 40, Mejora: 30, Hábitos: 20, Convivencia: 10 },
  PRIMARIA: { Rendimiento: 35, Mejora: 30, Hábitos: 20, Convivencia: 15 },
};
const QUE_MIDE = {
  Rendimiento: 'El promedio de sus cursos en el mes',
  Mejora: 'Cuánto subió respecto al mes anterior',
  Hábitos: 'Asistencia, puntualidad, tareas y lectura',
  Convivencia: 'Participación, respeto y trabajo en equipo',
};

function Indice() {
  const [nivel, setNivel] = useState('SECUNDARIA');
  return (
    <>
      <div className="p-cabecera" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div className="p-cabecera">
          <p className="p-eyebrow">El índice</p>
          <h2 className="p-h2">
            Qué mide el <span className="p-acento">Índice Impulso</span>
          </h2>
        </div>
        <div className="p-botones" role="group" aria-label="Nivel">
          {['SECUNDARIA', 'PRIMARIA'].map((n) => (
            <button key={n} type="button" className="p-boton" aria-pressed={nivel === n} onClick={() => setNivel(n)}>
              {n === 'SECUNDARIA' ? 'Secundaria' : 'Primaria'}
            </button>
          ))}
        </div>
      </div>
      <div>
        {Object.entries(PESOS[nivel]).map(([nombre, peso], i) => (
          <div key={nombre} className="p-fila-barra p-entra" style={{ '--i': i }}>
            <p className="p-nombre">{nombre}</p>
            <div>
              <div className="p-barra entra" style={{ width: peso * 20, '--i': i }}>
                {peso} %
              </div>
            </div>
            <p className="p-texto">{QUE_MIDE[nombre]}</p>
          </div>
        ))}
      </div>
      <div className="p-cabecera">
        <p className="p-lead" style={{ color: '#f7f4d5' }}>
          Como la mejora pesa 30 %, quien sube también avanza, aunque no tenga las mejores notas.
        </p>
        <p className="p-chico">
          {nivel === 'SECUNDARIA'
            ? 'Toca "Primaria": en los más pequeños la convivencia pesa más.'
            : 'En primaria la convivencia pesa 15 % y el rendimiento 35 %.'}
        </p>
      </div>
    </>
  );
}

/* ---------- 5. Cómo funciona cada mes ---------- */
const ETAPAS = [
  ['El profesor registra', 'Pruebas, tareas y exámenes en un registro tipo Excel, y la asistencia del día.'],
  ['El tutor completa', 'Los hábitos del mes y la convivencia de cada estudiante.'],
  ['El sistema calcula', 'El índice, el puesto y la zona, y propone beneficios y metas cortas.'],
  ['El tutor decide', 'Aprueba o descarta. El estudiante y su familia lo ven en su portal.'],
];

function Flujo({ paso }) {
  return (
    <>
      <div className="p-cabecera">
        <p className="p-eyebrow">Cómo funciona</p>
        <h2 className="p-h2">
          Así funciona <span className="p-acento">cada mes</span>
        </h2>
      </div>
      <div className="p-ciclo">
        <div className="p-riel-fondo" style={{ left: 36, width: 3 * 424, right: 'auto' }} aria-hidden />
        <div className="p-riel-lleno" style={{ left: 36, width: paso * 424 }} aria-hidden />
        {ETAPAS.map(([titulo, texto], i) => (
          <div key={titulo} className={`p-etapa ${visible(i <= paso)}`}>
            <p className="p-nodo">{i + 1}</p>
            <h3 className="p-h3">{titulo}</h3>
            <p className="p-texto">{texto}</p>
          </div>
        ))}
      </div>
      <p className={`p-lead ${visible(paso >= 3)}`}>El sistema propone; siempre decide una persona.</p>
    </>
  );
}

/* ---------- 6. Las tres zonas ---------- */
const ZONAS = [
  {
    id: 'destacada',
    nombre: 'Zona Destacada',
    cuantos: 5,
    quien: 'Los 5 con mayor índice del aula, con promedio mayor a 13.',
    recibe: 'Diploma del mes, insignia Destacado y el rol de mentor de un compañero.',
  },
  {
    id: 'avance',
    nombre: 'Zona Avance',
    cuantos: 12,
    quien: 'Promedio mayor a 13, fuera del Top 5.',
    recibe: 'Siguen sus metas para subir. Quienes más mejoraron en el mes ganan la mención Top mejora.',
  },
  {
    id: 'impulso',
    nombre: 'Zona Impulso',
    cuantos: 9,
    quien: 'Promedio de 13 o menos.',
    recibe: 'Plan de apoyo con metas cortas, reforzamiento en su curso más bajo y un compañero mentor. No es un castigo.',
  },
];

function Zonas() {
  const [elegida, setElegida] = useState(null);
  const z = ZONAS.find((x) => x.id === elegida);
  return (
    <>
      <div className="p-cabecera">
        <p className="p-eyebrow">Las tres zonas</p>
        <h2 className="p-h2">
          Tres zonas, <span className="p-acento">una respuesta para cada una</span>
        </h2>
        <p className="p-chico">Ejemplo con los datos de prueba: aula 3.° B en noviembre, 26 estudiantes evaluados.</p>
      </div>
      <div className="p-reparto">
        {ZONAS.map((x, i) => (
          <button
            key={x.id}
            type="button"
            className={`p-segmento ${x.id} ${elegida ? 'hay-eleccion' : ''}`}
            style={{ flex: x.cuantos, '--i': i }}
            aria-pressed={elegida === x.id}
            onClick={() => setElegida((v) => (v === x.id ? null : x.id))}
          >
            {x.cuantos}
            <span>{x.nombre}</span>
          </button>
        ))}
      </div>
      <div className="p-detalle-zona" aria-live="polite">
        {z ? (
          <div key={z.id} className="p-entra p-cabecera">
            <h3 className="p-h3" style={{ fontSize: 40 }}>
              {z.nombre}
            </h3>
            <p className="p-lead">
              <b>Quiénes:</b> {z.quien}
            </p>
            <p className="p-lead">
              <b>Qué reciben:</b> {z.recibe}
            </p>
          </div>
        ) : (
          <p className="p-lead">Toca una zona para ver quiénes están en ella y qué reciben.</p>
        )}
      </div>
      <p className="p-chico">
        Al cierre del año, con el promedio de todo el año: media beca, descuento en la pensión y orientación para el COAR o la
        universidad.
      </p>
    </>
  );
}

/* ---------- 7. Para quién es (con su pantalla) ---------- */
const ROLES = [
  ['Profesor', 'profesor', 'Registra sus notas como en Excel y ve, en cada aula donde enseña, quién necesita reforzamiento.', 'Vista del profesor: estudiantes de su curso con promedio, cambio, asistencia y reforzamiento'],
  ['Tutor', 'ranking', 'Ve el ranking de su aula, aprueba beneficios, pone metas, atiende alertas y lleva la mentoría.', 'Ranking del aula del tutor con zonas, evolución y Top 5'],
  ['Estudiante', 'estudiante', 'Ve sus notas, su zona, sus metas y lo que ganó, explicado en simple.', 'Portal del estudiante con sus pendientes y su mentoría'],
  ['Familia', 'familia', 'Entra con su DNI y ve a cada hijo, su libreta y consejos para ayudarlo en casa.', 'Portal de la familia con consejos para ayudar en casa'],
  ['Dirección', 'panel', 'Ve todo el colegio, compara aulas y cursos, y sabe quién tiene notas atrasadas.', 'Panel del colegio con promedio general, zonas y su evolución'],
];

function ConCaptura({ eyebrow, titulo, opciones, etiqueta }) {
  const [elegido, setElegido] = useState(0);
  const [nombre, imagen, texto, alt] = opciones[elegido];
  return (
    <>
      <img key={imagen} className="p-captura cambia" src={IMG(imagen)} alt={alt} />
      <div className="p-col-texto">
        <div className="p-cabecera">
          <p className="p-eyebrow">{eyebrow}</p>
          <h2 className="p-h2" style={{ fontSize: 52 }}>
            {titulo}
          </h2>
        </div>
        <div className="p-pestanas" role="group" aria-label={etiqueta}>
          {opciones.map(([n], i) => (
            <button key={n} type="button" className="p-pestana" aria-pressed={i === elegido} onClick={() => setElegido(i)}>
              {n}
            </button>
          ))}
        </div>
        <p key={nombre} className="p-lead p-entra" aria-live="polite">
          {texto}
        </p>
      </div>
    </>
  );
}

function Roles() {
  return (
    <ConCaptura
      eyebrow="Para quién es"
      titulo={
        <>
          Una herramienta, <span className="p-acento">cinco miradas</span>
        </>
      }
      opciones={ROLES}
      etiqueta="Quién usa el sistema"
    />
  );
}

/* ---------- 8. Apoyo a tiempo ---------- */
const APOYO = [
  ['Alertas tempranas', 'alertas', 'Quién bajó a 13 o menos, quién bajó fuerte y quién falta mucho, antes de que cierre el mes. El tutor las marca como atendidas.', 'Alertas tempranas del aula 3.° B'],
  ['Mentoría par', 'mentorias', 'Un compañero del Top 5 lo acompaña una vez por semana. Si pasan más de 10 días sin reunirse, el sistema avisa.', 'Mentorías del aula con su seguimiento y las parejas sugeridas'],
];

function Apoyo() {
  return (
    <ConCaptura
      eyebrow="Apoyo a tiempo"
      titulo={
        <>
          Actuar <span className="p-acento">antes de que cierre el mes</span>
        </>
      }
      opciones={APOYO}
      etiqueta="Herramientas de apoyo"
    />
  );
}

/* ---------- 9. Información cuidada ---------- */
const CUIDADO = [
  ['Cada quien ve lo suyo', 'El profesor, sus cursos; el tutor, su aula; la familia, solo a sus hijos.'],
  ['Ninguna nota cambia sin rastro', 'Queda anotado quién cambió cada nota y cuándo. Un bimestre cerrado solo cambia con permiso de la dirección.'],
  ['Cada mes queda guardado', 'Al terminar el mes, el ranking se guarda solo y ya no cambia después.'],
  ['Contraseñas propias', 'Al primer ingreso cada persona elige la suya. Si la olvida, el colegio le da una temporal en persona.'],
];

function Cuidado({ paso }) {
  return (
    <>
      <div className="p-cabecera">
        <p className="p-eyebrow">Información cuidada</p>
        <h2 className="p-h2">
          Datos de menores, <span className="p-acento">bien cuidados</span>
        </h2>
      </div>
      <div className="p-cuatro">
        {CUIDADO.map(([titulo, texto], i) => (
          <div key={titulo} className={`p-punto-c ${visible(i <= paso)}`}>
            <p className="p-num">{String(i + 1).padStart(2, '0')}</p>
            <h3 className="p-h3">{titulo}</h3>
            <p className="p-texto">{texto}</p>
          </div>
        ))}
      </div>
    </>
  );
}

/* ---------- 10. Lo que cambia ---------- */
const CAMBIOS = [
  ['La libreta llega cada bimestre', 'Seguimiento mes a mes, con alertas'],
  ['Cada profesor ve solo su curso', 'El tutor ve al estudiante completo'],
  ['La familia se entera al final', 'La familia sabe cómo va y cómo ayudar'],
  ['Bajar de nota no tiene respuesta', 'Plan de apoyo, metas y un mentor'],
];

function Cierre({ paso }) {
  return (
    <>
      <div className="p-cabecera">
        <p className="p-eyebrow">Lo que cambia</p>
        <h2 className="p-h2">
          De la libreta que llega tarde <span className="p-acento">al apoyo a tiempo</span>
        </h2>
      </div>
      <div>
        {CAMBIOS.map(([antes, ahora], i) => (
          <div key={antes} className="p-fila-cambio">
            <p className="p-antes">{antes}</p>
            <div className={`p-flecha clara ${visible(i < paso)}`} aria-hidden />
            <p className={`p-ahora ${visible(i < paso)}`}>{ahora}</p>
          </div>
        ))}
      </div>
      <div className={visible(paso >= 4)} style={{ display: 'flex', alignItems: 'center', gap: 32 }}>
        <Link to="/login" className="p-enlace-app">
          Probar el sistema
        </Link>
        <p className="p-lead">Cuentas de prueba en el inicio de sesión (contraseña Impulso2026).</p>
      </div>
    </>
  );
}

/* ---------- Presentación ---------- */
const DIAPOS = [
  { titulo: 'Ranking Impulso', Vista: Portada, pasos: 0 },
  { titulo: 'El problema', Vista: Problema, pasos: 3, entre: true },
  { titulo: 'La idea', Vista: Idea, pasos: 2, claro: true, entre: true },
  { titulo: 'Qué mide el Índice Impulso', Vista: Indice, pasos: 0, entre: true },
  { titulo: 'Cómo funciona cada mes', Vista: Flujo, pasos: 3, claro: true, entre: true },
  { titulo: 'Las tres zonas', Vista: Zonas, pasos: 0, claro: true, entre: true },
  { titulo: 'Para quién es', Vista: Roles, pasos: 0 },
  { titulo: 'Apoyo a tiempo', Vista: Apoyo, pasos: 0 },
  { titulo: 'Información cuidada', Vista: Cuidado, pasos: 3, claro: true, entre: true },
  { titulo: 'Lo que cambia', Vista: Cierre, pasos: 4, entre: true },
];

const desdeHash = () => {
  const n = Number(window.location.hash.replace('#', ''));
  return Number.isInteger(n) && n >= 1 && n <= DIAPOS.length ? n - 1 : 0;
};

export default function Presentacion() {
  const [actual, setActual] = useState(desdeHash);
  const [paso, setPaso] = useState(0);
  const [escala, setEscala] = useState(1);
  const fondo = useRef(null);

  // El lienzo de 1920 × 1080 se escala para entrar en la pantalla (deja 64 px abajo para los controles)
  useEffect(() => {
    const medir = () => setEscala(Math.min(window.innerWidth / 1920, (window.innerHeight - 64) / 1080));
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, []);

  useEffect(() => {
    document.title = `${DIAPOS[actual].titulo} | Ranking Impulso`;
    window.history.replaceState(null, '', `#${actual + 1}`);
  }, [actual]);

  const irA = useCallback((n, pasoInicial = 0) => {
    setActual(Math.max(0, Math.min(DIAPOS.length - 1, n)));
    setPaso(pasoInicial);
  }, []);

  const avanzar = useCallback(() => {
    if (paso < DIAPOS[actual].pasos) setPaso(paso + 1);
    else if (actual < DIAPOS.length - 1) irA(actual + 1);
  }, [actual, paso, irA]);

  const retroceder = useCallback(() => {
    if (paso > 0) setPaso(paso - 1);
    else if (actual > 0) irA(actual - 1, DIAPOS[actual - 1].pasos);
  }, [actual, paso, irA]);

  const pantallaCompleta = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else fondo.current?.requestFullscreen?.();
  }, []);

  useEffect(() => {
    const tecla = (e) => {
      // Dentro de un botón, Enter y Espacio son para el botón
      const enControl = e.target.closest?.('button, a');
      if (['ArrowRight', 'PageDown'].includes(e.key) || (e.key === ' ' && !enControl)) {
        e.preventDefault();
        avanzar();
      } else if (['ArrowLeft', 'PageUp'].includes(e.key)) {
        e.preventDefault();
        retroceder();
      } else if (e.key === 'Home') irA(0);
      else if (e.key === 'End') irA(DIAPOS.length - 1, DIAPOS.at(-1).pasos);
      else if (e.key === 'f' || e.key === 'F') pantallaCompleta();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [avanzar, retroceder, irA, pantallaCompleta]);

  const { Vista, titulo, claro, entre, pasos } = DIAPOS[actual];
  const total = DIAPOS.length;
  const progreso = ((actual + (pasos ? paso / (pasos + 1) : 0)) / (total - 1)) * 100;

  return (
    <div ref={fondo} className="p-fondo">
      <div className="p-progreso" style={{ width: `${Math.min(progreso, 100)}%` }} aria-hidden />
      <main
        className="p-escenario"
        aria-roledescription="presentación"
        style={{ transform: `translate(-50%, -50%) scale(${escala})` }}
        onClick={(e) => {
          if (!e.target.closest('button, a')) avanzar();
        }}
      >
        <section
          key={actual}
          className={`p-diapo ${claro ? 'claro' : ''} ${entre ? 'entre' : ''}`}
          aria-roledescription="diapositiva"
          aria-label={`${actual + 1} de ${total}: ${titulo}`}
        >
          <Vista paso={paso} />
        </section>
      </main>
      <p className="p-girar">Gira el celular para verla más grande</p>
      <p className="p-sr" aria-live="polite">
        Diapositiva {actual + 1} de {total}: {titulo}
      </p>
      <nav className="p-controles" aria-label="Controles de la presentación">
        <div className="p-grupo">
          <Link to="/login">
            <span className="p-largo">Entrar al sistema</span>
            <span className="p-corto">Sistema</span>
          </Link>
        </div>
        <div className="p-grupo">
          <button type="button" onClick={retroceder} disabled={actual === 0 && paso === 0} aria-label="Anterior">
            ←
          </button>
          <span aria-hidden style={{ minWidth: 72, textAlign: 'center' }}>
            {actual + 1} / {total}
          </span>
          <button type="button" onClick={avanzar} disabled={actual === total - 1 && paso === pasos} aria-label="Siguiente">
            →
          </button>
        </div>
        <div className="p-grupo">
          <button type="button" onClick={pantallaCompleta}>
            <span className="p-largo">Pantalla completa (F)</span>
            <span className="p-corto">Completa</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
