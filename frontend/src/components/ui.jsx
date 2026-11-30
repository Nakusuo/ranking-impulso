import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { IconoCerrar } from './Iconos.jsx';

/* ---------- Utilidades ---------- */

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
export const nombreMes = (p) => (p ? `${MESES[p.mes - 1]} ${p.anio}` : '');
export const nombreMesTitulo = (p) => {
  const t = nombreMes(p);
  return t.charAt(0).toUpperCase() + t.slice(1);
};
export const nombreNivel = (n) => (n === 'PRIMARIA' ? 'Primaria' : 'Secundaria');
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];
/** "2026-11-06" → "6 nov" */
export const fechaCorta = (iso) => {
  if (!iso) return '';
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MESES_CORTOS[m - 1]}`;
};
/** Nombres largos de cursos abreviados para tablas */
export const cursoCorto = (nombre) =>
  ({
    'Desarrollo Personal, Ciudadanía y Cívica': 'DPCC',
    'Educación para el Trabajo': 'EPT',
    'Ciencia y Tecnología': 'Ciencia',
    'Ciencias Sociales': 'Sociales',
    'Educación Física': 'Ed. Física',
    'Personal Social': 'Personal Social',
    'Arte y Cultura': 'Arte',
  })[nombre] ?? nombre;

/** Número con un decimal y coma decimal: 16,0 */
export const uno = (n) => Number(n).toFixed(1).replace('.', ',');
export const iniciales = (nombre = '') =>
  nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

// "Hoy" según la API (en una demo puede ser una fecha fija); mientras no llega, el del navegador en Lima
let hoyDelSistema = null;
export const fijarHoy = (iso) => {
  hoyDelSistema = iso ?? null;
};
export const hoyIso = () => hoyDelSistema ?? new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });

export const fechaHoy = () => {
  const [y, m, d] = hoyIso().split('-').map(Number);
  const dia = DIAS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${dia.charAt(0).toUpperCase() + dia.slice(1)}, ${d} de ${MESES[m - 1]} de ${y}`;
};

/** Pide datos a la API y devuelve { datos, error, cargando, recargar }. */
export function useApi(ruta) {
  const [estado, setEstado] = useState({ datos: null, error: null, cargando: true });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!ruta) return;
    let activo = true;
    setEstado((e) => ({ ...e, cargando: true, error: null }));
    api(ruta)
      .then((datos) => activo && setEstado({ datos, error: null, cargando: false }))
      .catch((error) => activo && setEstado({ datos: null, error, cargando: false }));
    return () => {
      activo = false;
    };
  }, [ruta, version]);
  const recargar = useCallback(() => setVersion((v) => v + 1), []);
  return { ...estado, recargar };
}

/* ---------- Botones y campos ---------- */

const estilosBoton = {
  primario: 'bg-acento text-acento-texto hover:bg-acento-hover border-transparent',
  secundario: 'bg-superficie text-texto border-borde hover:bg-superficie-2',
  peligro: 'bg-superficie text-peligro border-borde hover:bg-peligro-suave',
  fantasma: 'bg-transparent text-texto-suave border-transparent hover:bg-superficie-2 hover:text-texto',
};

export function Boton({ variante = 'secundario', cargando = false, className = '', children, disabled, ...props }) {
  return (
    <button
      {...props}
      disabled={disabled || cargando}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-full border px-5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${estilosBoton[variante]} ${className}`}
    >
      {cargando && <Giro />}
      {children}
    </button>
  );
}

export function Campo({ etiqueta, error, ayuda, id, className = '', ...props }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {etiqueta}
      </label>
      <input
        id={id}
        {...props}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${id}-error` : ayuda ? `${id}-ayuda` : undefined}
        className={`block min-h-11 w-full rounded-xl border bg-superficie px-3.5 text-base text-texto placeholder:text-texto-suave/70 ${error ? 'border-peligro' : 'border-borde'}`}
      />
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-sm text-peligro">
          {error}
        </p>
      ) : ayuda ? (
        <p id={`${id}-ayuda`} className="mt-1 text-xs text-texto-suave">
          {ayuda}
        </p>
      ) : null}
    </div>
  );
}

export function Selector({ etiqueta, error, ayuda, id, className = '', children, ...props }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {etiqueta}
      </label>
      <select
        id={id}
        {...props}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${id}-error` : ayuda ? `${id}-ayuda` : undefined}
        className={`block min-h-11 w-full rounded-xl border bg-superficie px-3 text-base text-texto ${error ? 'border-peligro' : 'border-borde'}`}
      >
        {children}
      </select>
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-sm text-peligro">
          {error}
        </p>
      ) : ayuda ? (
        <p id={`${id}-ayuda`} className="mt-1 text-xs text-texto-suave">
          {ayuda}
        </p>
      ) : null}
    </div>
  );
}

export function Casilla({ etiqueta, ayuda, id, ...props }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-sm">
      <input id={id} type="checkbox" {...props} className="mt-0.5 size-5 shrink-0 accent-[var(--acento)]" />
      <span>
        <span className="font-medium">{etiqueta}</span>
        {ayuda && <span className="block text-xs text-texto-suave">{ayuda}</span>}
      </span>
    </label>
  );
}

/** Cabecera de una pantalla: título, explicación corta y acciones a la derecha. */
export function Cabecera({ titulo, descripcion, children }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-bold">{titulo}</h1>
        {descripcion && <p className="mt-1 text-sm text-texto-suave">{descripcion}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

/** Mensaje de error de un formulario. */
export function ErrorFormulario({ mensaje }) {
  if (!mensaje) return null;
  return (
    <p role="alert" className="rounded-lg bg-peligro-suave px-3 py-2 text-sm text-peligro">
      {mensaje}
    </p>
  );
}

/** Errores de la API campo por campo: { campo: mensaje }. */
export const erroresPorCampo = (err) => Object.fromEntries((err.detalles ?? []).filter((d) => d.campo).map((d) => [d.campo, d.mensaje]));

/* ---------- Estados ---------- */

function Giro() {
  return <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />;
}

export function Cargando({ texto = 'Cargando' }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-16 text-texto-suave">
      <Giro />
      <span>{texto}…</span>
    </div>
  );
}

export function CajaError({ error, alReintentar }) {
  return (
    <div role="alert" className="rounded-2xl border border-peligro/30 bg-peligro-suave p-4 text-sm">
      <p className="font-semibold text-peligro">No se pudo cargar la información</p>
      <p className="mt-1 text-texto">{error?.message}</p>
      {alReintentar && (
        <Boton className="mt-3" onClick={alReintentar}>
          Reintentar
        </Boton>
      )}
    </div>
  );
}

/* ---------- Zonas ---------- */

// El color identifica la zona, pero siempre va junto a su nombre escrito.
export const ZONAS = {
  DESTACADA: { nombre: 'Destacada', color: 'var(--zona-destacada)', punto: 'bg-zona-destacada' },
  AVANCE: { nombre: 'Avance', color: 'var(--zona-avance)', punto: 'bg-zona-avance' },
  IMPULSO: { nombre: 'Impulso', color: 'var(--zona-impulso)', punto: 'bg-zona-impulso' },
};
export const ORDEN_ZONAS = ['DESTACADA', 'AVANCE', 'IMPULSO'];

export function EtiquetaZona({ zona }) {
  const z = ZONAS[zona];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-superficie-2 py-1 pl-2 pr-2.5 text-xs font-semibold text-texto">
      <span className={`size-2 rounded-full ${z.punto}`} aria-hidden />
      {z.nombre}
    </span>
  );
}

/** Grupo de botones tipo píldora para filtrar */
export function Filtros({ opciones, valor, alCambiar, etiqueta }) {
  return (
    <div role="group" aria-label={etiqueta} className="inline-flex max-w-full gap-1 overflow-x-auto rounded-full bg-superficie p-1 shadow-tarjeta">
      {opciones.map((o) => (
        <button
          key={o.valor}
          onClick={() => alCambiar(o.valor)}
          aria-pressed={valor === o.valor}
          className={`min-h-9 shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors ${
            valor === o.valor ? 'bg-acento text-acento-texto' : 'text-texto-suave hover:text-texto'
          }`}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}

/* ---------- Ventana modal ---------- */

export function Modal({ abierto, alCerrar, titulo, children, ancho = 'max-w-lg' }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);
  return (
    <dialog
      ref={ref}
      onClose={alCerrar}
      onCancel={(e) => {
        e.preventDefault();
        alCerrar();
      }}
      aria-labelledby="modal-titulo"
      className={`m-auto w-[calc(100%-2rem)] ${ancho} rounded-3xl border-0 bg-superficie p-0 text-texto shadow-2xl`}
    >
      {abierto && (
        <div className="flex max-h-[90dvh] flex-col">
          <div className="flex items-center justify-between gap-4 border-b border-borde px-6 py-4">
            <h2 id="modal-titulo" className="text-lg font-semibold">
              {titulo}
            </h2>
            <button
              onClick={alCerrar}
              aria-label="Cerrar"
              className="-mr-2 grid size-11 place-items-center rounded-full text-texto-suave hover:bg-superficie-2"
            >
              <IconoCerrar />
            </button>
          </div>
          <div className="overflow-y-auto px-6 py-5">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export function Confirmar({ abierto, titulo, mensaje, textoConfirmar, alConfirmar, alCerrar, cargando, variante = 'peligro' }) {
  return (
    <Modal abierto={abierto} alCerrar={alCerrar} titulo={titulo} ancho="max-w-md">
      <p className="text-sm text-texto-suave">{mensaje}</p>
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Boton onClick={alCerrar}>Cancelar</Boton>
        <Boton variante={variante} cargando={cargando} onClick={alConfirmar}>
          {textoConfirmar}
        </Boton>
      </div>
    </Modal>
  );
}

/* ---------- Avisos breves (toasts) ---------- */

const AvisoContext = createContext(() => {});
export const useAviso = () => useContext(AvisoContext);

export function AvisoProvider({ children }) {
  const [aviso, setAviso] = useState(null);
  const temporizador = useRef(null);
  const mostrar = useCallback((texto, tipo = 'ok') => {
    clearTimeout(temporizador.current);
    setAviso({ texto, tipo, id: Date.now() });
    temporizador.current = setTimeout(() => setAviso(null), 3500);
  }, []);
  return (
    <AvisoContext.Provider value={mostrar}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4">
        {aviso && (
          <div
            key={aviso.id}
            className={`pointer-events-auto rounded-full border px-5 py-3 text-sm font-medium shadow-lg ${
              aviso.tipo === 'error' ? 'border-peligro/40 bg-peligro-suave text-peligro' : 'border-borde bg-superficie text-texto'
            }`}
          >
            {aviso.texto}
          </div>
        )}
      </div>
    </AvisoContext.Provider>
  );
}
