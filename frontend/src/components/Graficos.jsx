import { useState } from 'react';
import { ORDEN_ZONAS, ZONAS, uno } from './ui.jsx';

const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
const porcentaje = (parte, total) => (total ? Math.round((parte / total) * 100) : 0);

/** Dona con la cantidad de estudiantes por zona. Leyenda con nombre, cantidad y % al lado. */
export function DonaZonas({ resumen }) {
  const [activa, setActiva] = useState(null);
  const total = ORDEN_ZONAS.reduce((s, z) => s + resumen[z], 0);
  const radio = 52;
  const circ = 2 * Math.PI * radio;
  const hueco = total > 1 ? 3 : 0; // separación entre segmentos, en px del trazo
  let acumulado = 0;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div className="relative size-40 shrink-0">
        <svg viewBox="0 0 128 128" className="size-full -rotate-90" role="img" aria-label="Distribución de estudiantes por zona">
          <circle cx="64" cy="64" r={radio} fill="none" stroke="var(--superficie-2)" strokeWidth="16" />
          {ORDEN_ZONAS.map((z) => {
            const largo = total ? (resumen[z] / total) * circ : 0;
            const inicio = acumulado;
            acumulado += largo;
            if (!largo) return null;
            return (
              <circle
                key={z}
                cx="64"
                cy="64"
                r={radio}
                fill="none"
                stroke={ZONAS[z].color}
                strokeWidth={activa === z ? 19 : 16}
                strokeDasharray={`${Math.max(largo - hueco, 0.5)} ${circ}`}
                strokeDashoffset={-inicio}
                onMouseEnter={() => setActiva(z)}
                onMouseLeave={() => setActiva(null)}
                className="transition-[stroke-width] duration-150"
              >
                <title>{`Zona ${ZONAS[z].nombre}: ${resumen[z]} (${porcentaje(resumen[z], total)} %)`}</title>
              </circle>
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-2xl font-bold tabular-nums">{activa ? resumen[activa] : total}</p>
            <p className="text-xs text-texto-suave">{activa ? `en ${ZONAS[activa].nombre}` : 'evaluados'}</p>
          </div>
        </div>
      </div>

      <ul className="w-full space-y-3">
        {ORDEN_ZONAS.map((z) => (
          <li
            key={z}
            onMouseEnter={() => setActiva(z)}
            onMouseLeave={() => setActiva(null)}
            className={`flex items-center justify-between gap-3 whitespace-nowrap rounded-xl px-3 py-2 text-sm ${activa === z ? 'bg-superficie-2' : ''}`}
          >
            <span className="flex items-center gap-2.5">
              <span className={`size-3 rounded-full ${ZONAS[z].punto}`} aria-hidden />
              {ZONAS[z].nombre}
            </span>
            <span className="tabular-nums">
              <strong>{resumen[z]}</strong>
              <span className="ml-2 text-texto-suave">{porcentaje(resumen[z], total)} %</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Columnas: % de estudiantes en Zona Impulso por mes.
 * Pasar el mouse muestra el detalle; hacer clic abre ese mes.
 */
export function ColumnasImpulso({ meses, periodoActual, alElegir, etiquetaPromedio = 'promedio del aula' }) {
  const [hover, setHover] = useState(null);
  const datos = meses
    .filter((m) => m.evaluados > 0)
    .map((m) => ({ ...m, pct: porcentaje(m.en_impulso, m.evaluados) }));
  if (datos.length === 0) return <p className="text-sm text-texto-suave">Aún no hay meses con registros.</p>;

  // Deja espacio arriba para la etiqueta del mes elegido
  const tope = Math.max(40, Math.ceil((Math.max(...datos.map((d) => d.pct)) + 6) / 10) * 10);
  const lineas = [0, tope / 2, tope];
  const detalle = datos.find((d) => d.id === hover) || datos.find((d) => d.id === periodoActual) || datos.at(-1);

  return (
    <div>
      <div className="relative">
        {/* Líneas guía discretas */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-44" aria-hidden>
          {lineas.map((l) => (
            <div key={l} className="absolute inset-x-0 flex items-center gap-2" style={{ bottom: `${(l / tope) * 100}%` }}>
              <span className="w-8 text-right text-[11px] tabular-nums text-texto-suave">{l} %</span>
              <span className={`h-px flex-1 ${l === 0 ? 'bg-borde' : 'bg-borde/60'}`} />
            </div>
          ))}
        </div>

        <ol className="relative ml-10 flex h-44 items-end gap-1.5 sm:gap-3">
          {datos.map((d) => {
            const actual = d.id === periodoActual;
            return (
              <li key={d.id} className="relative flex h-full flex-1 items-end justify-center">
                {actual && (
                  <span className="absolute whitespace-nowrap text-xs font-semibold tabular-nums" style={{ bottom: `calc(${(d.pct / tope) * 100}% + 4px)` }}>
                    {d.pct} %
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => alElegir(d.id)}
                  onMouseEnter={() => setHover(d.id)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(d.id)}
                  onBlur={() => setHover(null)}
                  aria-label={`${MESES_LARGOS[d.mes - 1]}: ${d.en_impulso} de ${d.evaluados} en Zona Impulso. Abrir este mes`}
                  className="group flex h-full w-full max-w-9 items-end"
                >
                  <span
                    className={`block w-full rounded-t-[4px] transition-colors ${
                      actual ? 'bg-zona-destacada' : 'bg-zona-impulso group-hover:bg-zona-avance'
                    }`}
                    style={{ height: `${Math.max((d.pct / tope) * 100, 1)}%` }}
                  />
                </button>
              </li>
            );
          })}
        </ol>

      </div>
      <ol className="ml-10 mt-2 flex gap-1.5 sm:gap-3" aria-hidden>
        {datos.map((d) => (
          <li
            key={d.id}
            className={`flex-1 text-center text-[11px] ${d.id === periodoActual ? 'font-bold text-texto' : 'text-texto-suave'}`}
          >
            {MESES_CORTOS[d.mes - 1]}
          </li>
        ))}
      </ol>
      {/* Detalle del mes señalado (o del mes abierto) debajo del gráfico, sin tapar las columnas */}
      <p aria-live="polite" className="mt-4 rounded-xl bg-superficie-2 px-4 py-2.5 text-sm">
        <span className="font-semibold capitalize">{MESES_LARGOS[detalle.mes - 1]}:</span> {detalle.en_impulso} de{' '}
        {detalle.evaluados} en Zona Impulso ({detalle.pct} %), {etiquetaPromedio} {uno(detalle.promedio)}
      </p>
    </div>
  );
}

/**
 * Columnas del promedio personal por mes (0 a 20) con una línea en 13.
 * El color de cada columna es la zona de ese mes; la leyenda lo explica.
 */
export function ColumnasPromedio({ meses, periodoActual, alElegir }) {
  const [hover, setHover] = useState(null);
  const datos = meses.filter((m) => m.promedio != null);
  if (datos.length === 0) return <p className="text-sm text-texto-suave">Aún no hay meses evaluados.</p>;
  const tope = 20;
  const detalle = datos.find((d) => d.periodoId === hover) || datos.find((d) => d.periodoId === periodoActual) || datos.at(-1);
  const zonasPresentes = ORDEN_ZONAS.filter((z) => datos.some((d) => d.zona === z));

  return (
    <div>
      <div className="relative">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-44" aria-hidden>
          {[0, 10, 20].map((l) => (
            <div key={l} className="absolute inset-x-0 flex items-center gap-2" style={{ bottom: `${(l / tope) * 100}%` }}>
              <span className="w-8 text-right text-[11px] tabular-nums text-texto-suave">{l}</span>
              <span className={`h-px flex-1 ${l === 0 ? 'bg-borde' : 'bg-borde/60'}`} />
            </div>
          ))}
          <div className="absolute inset-x-0 flex items-center gap-2" style={{ bottom: `${(13 / tope) * 100}%` }}>
            <span className="w-8 text-right text-[11px] font-bold tabular-nums text-texto">13</span>
            <span className="h-0 flex-1 border-t-2 border-dashed border-texto/40" />
          </div>
        </div>
        <ol className="relative ml-10 flex h-44 items-end gap-1.5 sm:gap-3">
          {datos.map((d) => (
            <li key={d.periodoId} className="relative flex h-full flex-1 items-end justify-center">
              <button
                type="button"
                onClick={() => alElegir?.(d.periodoId)}
                onMouseEnter={() => setHover(d.periodoId)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(d.periodoId)}
                onBlur={() => setHover(null)}
                aria-label={`${MESES_LARGOS[d.mes - 1]}: promedio ${uno(d.promedio)}, zona ${ZONAS[d.zona].nombre}`}
                className="flex h-full w-full max-w-9 items-end"
              >
                <span
                  className={`block w-full rounded-t-[4px] ${ZONAS[d.zona].punto} ${
                    d.periodoId === periodoActual ? 'ring-2 ring-texto ring-offset-2 ring-offset-superficie' : ''
                  }`}
                  style={{ height: `${(d.promedio / tope) * 100}%` }}
                />
              </button>
            </li>
          ))}
        </ol>
      </div>
      <ol className="ml-10 mt-2 flex gap-1.5 sm:gap-3" aria-hidden>
        {datos.map((d) => (
          <li key={d.periodoId} className={`flex-1 text-center text-[11px] ${d.periodoId === periodoActual ? 'font-bold text-texto' : 'text-texto-suave'}`}>
            {MESES_CORTOS[d.mes - 1]}
          </li>
        ))}
      </ol>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm">
          <span className="font-semibold capitalize">{MESES_LARGOS[detalle.mes - 1]}:</span> promedio {uno(detalle.promedio)}, Zona{' '}
          {ZONAS[detalle.zona].nombre}
        </p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-texto-suave">
          {zonasPresentes.map((z) => (
            <li key={z} className="flex items-center gap-1.5">
              <span className={`size-2.5 rounded-full ${ZONAS[z].punto}`} aria-hidden />
              {ZONAS[z].nombre}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-texto/40" aria-hidden />
            Meta: más de 13
          </li>
        </ul>
      </div>
    </div>
  );
}

/**
 * Barra apilada con la parte de cada zona (Destacada, Avance, Impulso).
 * Siempre va con los números escritos al lado o debajo: el color solo refuerza.
 */
export function BarraZonas({ zonas, className = '' }) {
  const total = ORDEN_ZONAS.reduce((s, z) => s + zonas[z], 0);
  const texto = ORDEN_ZONAS.map((z) => `${ZONAS[z].nombre} ${zonas[z]}`).join(', ');
  return (
    <div role="img" aria-label={total ? texto : 'Sin evaluados'} className={`flex h-2.5 overflow-hidden rounded-full bg-superficie-2 ${className}`}>
      {total > 0 &&
        ORDEN_ZONAS.map((z) =>
          zonas[z] ? <span key={z} className={ZONAS[z].punto} style={{ width: `${(zonas[z] / total) * 100}%` }} /> : null,
        )}
    </div>
  );
}

/**
 * Columnas del promedio de un estudiante en un curso por mes (0 a 20), con una marca del promedio del aula
 * y la línea de 13. En verde musgo si pasa de 13; en musgo claro si es 13 o menos.
 */
export function ColumnasCurso({ meses }) {
  const conAula = meses.some((m) => m.promedioAula != null);
  const [hover, setHover] = useState(null);
  const datos = meses.filter((m) => m.promedio != null);
  if (datos.length === 0) return <p className="text-sm text-texto-suave">Aún no tiene notas en este curso.</p>;
  const tope = 20;
  const detalle = datos.find((d) => d.periodoId === hover) || datos.at(-1);
  return (
    <div>
      <div className="relative">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-44" aria-hidden>
          {[0, 10, 20].map((l) => (
            <div key={l} className="absolute inset-x-0 flex items-center gap-2" style={{ bottom: `${(l / tope) * 100}%` }}>
              <span className="w-8 text-right text-[11px] tabular-nums text-texto-suave">{l}</span>
              <span className={`h-px flex-1 ${l === 0 ? 'bg-borde' : 'bg-borde/60'}`} />
            </div>
          ))}
          <div className="absolute inset-x-0 flex items-center gap-2" style={{ bottom: `${(13 / tope) * 100}%` }}>
            <span className="w-8 text-right text-[11px] font-bold tabular-nums text-texto">13</span>
            <span className="h-0 flex-1 border-t-2 border-dashed border-texto/40" />
          </div>
        </div>
        <ol className="relative ml-10 flex h-44 items-end gap-1.5 sm:gap-3">
          {datos.map((d) => (
            <li key={d.periodoId} className="relative flex h-full flex-1 items-end justify-center">
              <button
                type="button"
                onMouseEnter={() => setHover(d.periodoId)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(d.periodoId)}
                onBlur={() => setHover(null)}
                aria-label={`${MESES_LARGOS[d.mes - 1]}: promedio ${uno(d.promedio)}${d.promedioAula != null ? `, aula ${uno(d.promedioAula)}` : ''}`}
                className="relative flex h-full w-full max-w-9 cursor-default items-end"
              >
                <span
                  className={`block w-full rounded-t-[4px] ${d.promedio > 13 ? 'bg-zona-avance' : 'bg-zona-impulso'} ${
                    d.periodoId === detalle.periodoId ? 'ring-2 ring-texto ring-offset-2 ring-offset-superficie' : ''
                  }`}
                  style={{ height: `${(d.promedio / tope) * 100}%` }}
                />
                {d.promedioAula != null && (
                  <span
                    aria-hidden
                    className="absolute -inset-x-1 h-0.5 rounded-full bg-texto"
                    style={{ bottom: `${(d.promedioAula / tope) * 100}%` }}
                  />
                )}
              </button>
            </li>
          ))}
        </ol>
      </div>
      <ol className="ml-10 mt-2 flex gap-1.5 sm:gap-3" aria-hidden>
        {datos.map((d) => (
          <li key={d.periodoId} className="flex-1 text-center text-[11px] text-texto-suave">
            {MESES_CORTOS[d.mes - 1]}
          </li>
        ))}
      </ol>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm">
          <span className="font-semibold capitalize">{MESES_LARGOS[detalle.mes - 1]}:</span> promedio {uno(detalle.promedio)}
          {detalle.promedioAula != null && <>, el aula {uno(detalle.promedioAula)}</>}
        </p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-texto-suave">
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-zona-avance" aria-hidden />
            Más de 13
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-zona-impulso" aria-hidden />
            13 o menos
          </li>
          {conAula && (
            <li className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full bg-texto" aria-hidden />
              Promedio del aula
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
