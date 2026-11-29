import { iniciales } from './ui.jsx';

// Altura de cada escalón: el 1.° al centro y más alto (orden visual 2, 1, 3).
const ESCALON = {
  1: { alto: 'h-28', fondo: 'bg-zona-impulso', orden: 'order-2' },
  2: { alto: 'h-20', fondo: 'bg-acento-suave', orden: 'order-1' },
  3: { alto: 'h-14', fondo: 'bg-acento-suave', orden: 'order-3' },
};

/**
 * Podio de los tres primeros. Cada estudiante: { id, nombre, detalle }.
 * El puesto se lee en el escalón y también en el texto para lectores de pantalla.
 */
export function Podio({ estudiantes, etiqueta = 'Podio' }) {
  const tres = estudiantes.slice(0, 3);
  if (!tres.length) return null;
  return (
    <ol aria-label={etiqueta} className="grid grid-cols-3 items-end gap-2">
      {tres.map((e, i) => {
        const puesto = i + 1;
        const { alto, fondo, orden } = ESCALON[puesto];
        return (
          <li key={e.id} className={`flex min-w-0 flex-col items-center text-center ${orden}`}>
            <span
              aria-hidden
              className={`grid size-11 place-items-center rounded-full border-2 border-superficie text-sm font-bold shadow-tarjeta ${
                puesto === 1 ? 'bg-acento text-acento-texto' : 'bg-superficie-2 text-texto'
              }`}
            >
              {iniciales(e.nombre)}
            </span>
            <span className="mt-1.5 line-clamp-2 w-full text-xs font-semibold leading-tight">
              <span className="sr-only">Puesto {puesto}: </span>
              {e.nombre}
            </span>
            {e.detalle && <span className="text-[0.7rem] leading-tight text-texto-suave">{e.detalle}</span>}
            <span
              aria-hidden
              className={`podio-escalon mt-2 grid w-full place-items-center rounded-t-2xl text-2xl font-bold text-acento-suave-texto ${alto} ${fondo}`}
              style={{ animationDelay: `${(3 - puesto) * 80}ms` }}
            >
              {puesto}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Filas numeradas desde un puesto (ej. 4.° y 5.° bajo el podio). */
export function FilasPuesto({ estudiantes, desde, render }) {
  if (!estudiantes.length) return null;
  return (
    <ol start={desde} className="mt-3 divide-y divide-borde/70">
      {estudiantes.map((e, i) => (
        <li key={e.id} className="flex items-center justify-between gap-3 py-2 text-sm">
          <span className="flex min-w-0 items-center gap-3">
            <span className="w-6 shrink-0 text-center font-bold tabular-nums text-texto-suave">{String(desde + i).padStart(2, '0')}</span>
            <span className="truncate font-medium">{e.nombre}</span>
          </span>
          {render?.(e)}
        </li>
      ))}
    </ol>
  );
}
