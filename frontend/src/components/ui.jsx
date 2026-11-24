import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

/* ---------- Utilidades ---------- */

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
export const nombreMes = (p) => (p ? `${MESES[p.mes - 1]} ${p.anio}` : '');
export const nombreMesTitulo = (p) => {
  const t = nombreMes(p);
  return t.charAt(0).toUpperCase() + t.slice(1);
};
export const nombreNivel = (n) => (n === 'PRIMARIA' ? 'Primaria' : 'Secundaria');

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
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${estilosBoton[variante]} ${className}`}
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
        className={`block min-h-10 w-full rounded-lg border bg-superficie px-3 text-base text-texto placeholder:text-texto-suave/70 ${error ? 'border-peligro' : 'border-borde'}`}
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
    <div role="alert" className="rounded-lg border border-peligro/40 bg-peligro-suave p-4 text-sm">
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

export const ZONAS = {
  DESTACADA: { nombre: 'Destacada', clase: 'bg-acento text-acento-texto border-transparent' },
  AVANCE: { nombre: 'Avance', clase: 'bg-superficie text-texto-suave border-borde' },
  IMPULSO: { nombre: 'Impulso', clase: 'bg-acento-suave text-acento-suave-texto border-transparent' },
};

export function EtiquetaZona({ zona }) {
  const z = ZONAS[zona];
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${z.clase}`}>
      {z.nombre}
    </span>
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
      className={`m-auto w-[calc(100%-2rem)] ${ancho} rounded-xl border border-borde bg-superficie p-0 text-texto shadow-xl`}
    >
      {abierto && (
        <div className="flex max-h-[90dvh] flex-col">
          <div className="flex items-center justify-between gap-4 border-b border-borde px-5 py-4">
            <h2 id="modal-titulo" className="text-lg font-semibold">
              {titulo}
            </h2>
            <button
              onClick={alCerrar}
              aria-label="Cerrar"
              className="grid size-9 place-items-center rounded-lg text-texto-suave hover:bg-superficie-2"
            >
              <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
                <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export function Confirmar({ abierto, titulo, mensaje, textoConfirmar, alConfirmar, alCerrar, cargando }) {
  return (
    <Modal abierto={abierto} alCerrar={alCerrar} titulo={titulo} ancho="max-w-md">
      <p className="text-sm text-texto-suave">{mensaje}</p>
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Boton onClick={alCerrar}>Cancelar</Boton>
        <Boton variante="peligro" cargando={cargando} onClick={alConfirmar}>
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
            className={`pointer-events-auto rounded-lg border px-4 py-3 text-sm font-medium shadow-lg ${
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
