import { Fragment, useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import { CajaError, Cargando, EtiquetaZona, ZONAS, nombreMes, useApi } from '../components/ui.jsx';

const FILTROS = [
  { valor: 'TODOS', texto: 'Todos' },
  { valor: 'DESTACADA', texto: 'Destacada' },
  { valor: 'AVANCE', texto: 'Avance' },
  { valor: 'IMPULSO', texto: 'Impulso' },
];

const pct = (n) => `${Math.round(n * 100)} %`;
const uno = (n) => Number(n).toFixed(1).replace('.', ',');
const formatoMejora = (m) => (m == null ? 'Sin dato' : m > 0 ? `+${uno(m)}` : uno(m));

function Distribucion({ resumen, total }) {
  const partes = ['DESTACADA', 'AVANCE', 'IMPULSO'].filter((z) => resumen[z] > 0);
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full border border-borde" aria-hidden>
        {partes.map((z) => (
          <div key={z} className={ZONAS[z].clase} style={{ width: `${(resumen[z] / total) * 100}%` }} />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {['DESTACADA', 'AVANCE', 'IMPULSO'].map((z) => (
          <li key={z} className="flex items-center gap-2">
            <span className={`size-3 rounded-full border ${ZONAS[z].clase}`} aria-hidden />
            <span>
              Zona {ZONAS[z].nombre}: <strong>{resumen[z]}</strong>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ListaLateral({ titulo, descripcion, items, vacio, render }) {
  return (
    <section className="rounded-xl border border-borde bg-superficie p-4">
      <h2 className="font-semibold">{titulo}</h2>
      <p className="text-sm text-texto-suave">{descripcion}</p>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-texto-suave">{vacio}</p>
      ) : (
        <ol className="mt-3 space-y-2">
          {items.map((e, i) => (
            <li key={e.id} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <span className="w-4 shrink-0 text-right text-texto-suave">{i + 1}</span>
                <span className="truncate">
                  {e.nombres} {e.apellidos.split(' ')[0]}
                </span>
              </span>
              {render(e)}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Componentes({ e, pesos }) {
  const filas = [
    ['Rendimiento', e.componentes.R, pesos.R],
    ['Mejora', e.componentes.M, pesos.M],
    ['Hábitos', e.componentes.H, pesos.H],
    ['Convivencia', e.componentes.C, pesos.C],
  ];
  return (
    <div className="grid gap-x-6 gap-y-2 py-1 sm:grid-cols-2 lg:grid-cols-4">
      {filas.map(([nombre, valor, peso]) => (
        <div key={nombre}>
          <div className="flex justify-between text-xs">
            <span className="text-texto-suave">
              {nombre} ({pct(peso)})
            </span>
            <span className="font-semibold tabular-nums">{uno(valor)}</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-superficie-2">
            <div className="h-full rounded-full bg-acento" style={{ width: `${valor}%` }} />
          </div>
        </div>
      ))}
      <p className="text-xs text-texto-suave sm:col-span-2 lg:col-span-4">
        Promedio del mes {uno(e.promedio)}
        {e.promedioAnterior != null && `, mes anterior ${uno(e.promedioAnterior)} (${formatoMejora(e.mejora)})`}.
      </p>
    </div>
  );
}

export default function Ranking() {
  const { aula, periodo } = useOutletContext();
  const { datos, error, cargando, recargar } = useApi(`/aulas/${aula.id}/ranking?periodo=${periodo.id}`);
  const [filtro, setFiltro] = useState('TODOS');
  const [abierto, setAbierto] = useState(null);

  if (cargando && !datos) return <Cargando texto="Calculando ranking" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { ranking, top5, topMejora, resumen, sinRegistro, pesos } = datos;
  const filas = filtro === 'TODOS' ? ranking : ranking.filter((e) => e.zona === filtro);

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-borde bg-superficie p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">Ranking de {nombreMes(periodo)}</h2>
          <p className="text-sm text-texto-suave">{ranking.length} estudiantes evaluados</p>
        </div>
        {ranking.length > 0 && (
          <div className="mt-4">
            <Distribucion resumen={resumen} total={ranking.length} />
          </div>
        )}
        <p className="mt-4 text-xs text-texto-suave">
          Índice = {pct(pesos.R)} rendimiento + {pct(pesos.M)} mejora + {pct(pesos.H)} hábitos + {pct(pesos.C)}{' '}
          convivencia. Con promedio de 13 o menos el estudiante entra a la Zona Impulso y recibe un plan de apoyo.
        </p>
      </section>

      {sinRegistro.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-borde bg-superficie-2 px-4 py-3 text-sm">
          <p>
            {sinRegistro.length === 1 ? 'Falta registrar a ' : `Faltan registrar ${sinRegistro.length} estudiantes: `}
            {sinRegistro.map((e) => `${e.nombres} ${e.apellidos.split(' ')[0]}`).join(', ')}.
          </p>
          <Link to={`../registro?periodo=${periodo.id}`} className="font-semibold text-acento hover:underline">
            Completar registro
          </Link>
        </div>
      )}

      {ranking.length === 0 ? (
        <p className="text-texto-suave">Aún no hay registros este mes. Empieza en la pestaña Registro del mes.</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
          <section className="min-w-0">
            <div role="group" aria-label="Filtrar por zona" className="mb-3 flex flex-wrap gap-2">
              {FILTROS.map((f) => (
                <button
                  key={f.valor}
                  onClick={() => setFiltro(f.valor)}
                  aria-pressed={filtro === f.valor}
                  className={`min-h-9 rounded-full border px-3.5 text-sm font-medium ${
                    filtro === f.valor
                      ? 'border-acento bg-acento-suave text-acento-suave-texto'
                      : 'border-borde bg-superficie text-texto-suave hover:text-texto'
                  }`}
                >
                  {f.texto}
                  {f.valor !== 'TODOS' && ` (${resumen[f.valor]})`}
                </button>
              ))}
            </div>

            <div className="overflow-hidden rounded-xl border border-borde bg-superficie">
              <table className="w-full text-sm">
                <thead className="bg-superficie-2 text-left text-xs uppercase tracking-wide text-texto-suave">
                  <tr>
                    <th scope="col" className="w-10 px-2 py-2.5 text-center sm:w-14 sm:px-3">Puesto</th>
                    <th scope="col" className="px-2 py-2.5 sm:px-3">Estudiante</th>
                    <th scope="col" className="hidden px-3 py-2.5 text-right sm:table-cell">Promedio</th>
                    <th scope="col" className="hidden px-3 py-2.5 text-right md:table-cell">Mejora</th>
                    <th scope="col" className="px-2 py-2.5 text-right sm:px-3">Índice</th>
                    <th scope="col" className="px-3 py-2.5">Zona</th>
                  </tr>
                </thead>
                <tbody>
                  {filas.map((e) => {
                    const expandido = abierto === e.id;
                    return (
                      <Fragment key={e.id}>
                        <tr className="border-t border-borde">
                          <td className="px-2 py-3 text-center font-semibold tabular-nums sm:px-3">{e.puesto}</td>
                          <td className="px-2 py-3 sm:px-3">
                            <button
                              onClick={() => setAbierto(expandido ? null : e.id)}
                              aria-expanded={expandido}
                              className="text-left hover:underline"
                            >
                              <span className="font-medium">
                                {e.apellidos}, {e.nombres}
                              </span>
                            </button>
                            {e.superacion && (
                              <span className="ml-2 rounded border border-acento px-1.5 py-0.5 text-xs font-semibold text-acento">
                                Superación
                              </span>
                            )}
                          </td>
                          <td className="hidden px-3 py-3 text-right tabular-nums sm:table-cell">{uno(e.promedio)}</td>
                          <td className="hidden px-3 py-3 text-right tabular-nums text-texto-suave md:table-cell">
                            {formatoMejora(e.mejora)}
                          </td>
                          <td className="px-2 py-3 text-right font-semibold tabular-nums sm:px-3">{uno(e.indice)}</td>
                          <td className="py-3 pl-2 pr-3 sm:px-3">
                            <EtiquetaZona zona={e.zona} />
                          </td>
                        </tr>
                        {expandido && (
                          <tr className="bg-superficie-2/60">
                            <td />
                            <td colSpan={5} className="px-3 pb-4 pt-1">
                              <Componentes e={e} pesos={pesos} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                  {filas.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-3 py-6 text-center text-texto-suave">
                        Nadie en esta zona este mes.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-texto-suave">Toca un nombre para ver cómo se calculó su índice.</p>
          </section>

          <aside className="space-y-4">
            <ListaLateral
              titulo="Top 5"
              descripcion="Mayor índice con promedio mayor a 13. Reciben reconocimiento y rol de mentor."
              items={top5}
              vacio="Nadie cumple los requisitos este mes."
              render={(e) => <span className="font-semibold tabular-nums">{uno(e.indice)}</span>}
            />
            <ListaLateral
              titulo="Top mejora"
              descripcion={
                datos.periodoAnterior
                  ? `Los que más subieron su promedio desde ${nombreMes(datos.periodoAnterior)}.`
                  : 'Se calcula desde el segundo mes.'
              }
              items={topMejora}
              vacio="Sin datos del mes anterior para comparar."
              render={(e) => <span className="font-semibold tabular-nums text-acento">{formatoMejora(e.mejora)}</span>}
            />
          </aside>
        </div>
      )}
    </div>
  );
}
