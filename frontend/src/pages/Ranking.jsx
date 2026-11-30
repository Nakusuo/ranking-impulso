import { Fragment, useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import { CajaError, Cargando, EtiquetaZona, Filtros, nombreMes, uno, useApi } from '../components/ui.jsx';
import { ColumnasImpulso, DonaZonas } from '../components/Graficos.jsx';
import { FilasPuesto, Podio } from '../components/Podio.jsx';

const pct = (n) => `${Math.round(n * 100)} %`;
const formatoMejora = (m) => (m == null ? 'Sin dato' : m > 0 ? `+${uno(m)}` : uno(m));
const nombreCorto = (e) => `${e.nombres} ${e.apellidos.split(' ')[0]}`;

function ListaLateral({ titulo, descripcion, items, vacio, render }) {
  return (
    <section className="tarjeta p-5">
      <h2 className="font-bold">{titulo}</h2>
      <p className="mt-0.5 text-xs text-texto-suave">{descripcion}</p>
      {items.length === 0 ? (
        <p className="mt-4 text-sm text-texto-suave">{vacio}</p>
      ) : (
        <ol className="mt-4 space-y-1">
          {items.map((e, i) => (
            <li key={e.id} className="flex items-center justify-between gap-3 rounded-xl px-2 py-1.5 text-sm hover:bg-superficie-2">
              <span className="flex min-w-0 items-center gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-superficie-2 text-xs font-bold tabular-nums">
                  {i + 1}
                </span>
                <span className="truncate">{nombreCorto(e)}</span>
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
    <div className="grid gap-x-8 gap-y-3 py-1 sm:grid-cols-2">
      {filas.map(([nombre, valor, peso]) => (
        <div key={nombre}>
          <div className="flex justify-between text-xs">
            <span className="text-texto-suave">
              {nombre} ({pct(peso)})
            </span>
            <span className="font-semibold tabular-nums">{uno(valor)}</span>
          </div>
          <div className="mt-1.5 h-1.5 rounded-full bg-superficie">
            <div className="h-full rounded-full bg-acento" style={{ width: `${valor}%` }} />
          </div>
        </div>
      ))}
      <p className="text-xs text-texto-suave sm:col-span-2">
        Promedio del mes {uno(e.promedio)}
        {e.promedioAnterior != null && `, mes anterior ${uno(e.promedioAnterior)} (${formatoMejora(e.mejora)})`}.
      </p>
    </div>
  );
}

export default function Ranking() {
  const { aula, periodo, elegirPeriodo } = useOutletContext();
  const { datos, error, cargando, recargar } = useApi(`/aulas/${aula.id}/ranking?periodo=${periodo.id}`);
  const evolucion = useApi(`/aulas/${aula.id}/evolucion`);
  const [filtro, setFiltro] = useState('TODOS');
  const [abierto, setAbierto] = useState(null);

  if (cargando && !datos) return <Cargando texto="Calculando ranking" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { ranking, top5, topMejora, resumen, sinRegistro, pesos } = datos;
  const filas = filtro === 'TODOS' ? ranking : ranking.filter((e) => e.zona === filtro);
  const mes = nombreMes(periodo);

  return (
    <div className="space-y-6">
      {datos.cierre && (
        <p role="status" className="rounded-2xl bg-superficie-2 px-4 py-3 text-sm text-texto-suave">
          {mes.charAt(0).toUpperCase() + mes.slice(1)} ya cerró: este es el ranking que quedó guardado el{' '}
          {new Date(datos.cierre.cerradoEn).toLocaleDateString('es-PE', { timeZone: 'America/Lima', day: 'numeric', month: 'long' })}
          {datos.cierre.automatico ? ' (cierre automático)' : ''}. Si después se corrige una nota, la libreta cambia pero este ranking no.
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <section className="tarjeta flex flex-col p-6">
          <h2 className="font-bold">Zonas en {mes}</h2>
          <p className="mt-0.5 text-xs text-texto-suave">{ranking.length} estudiantes evaluados</p>
          <div className="mt-5 flex flex-1 items-center">
            {ranking.length > 0 ? (
              <DonaZonas resumen={resumen} />
            ) : (
              <p className="text-sm text-texto-suave">Aún no hay registros este mes.</p>
            )}
          </div>
        </section>

        <section className="tarjeta p-6">
          <h2 className="font-bold">Estudiantes en Zona Impulso por mes</h2>
          <p className="mb-5 mt-0.5 text-xs text-texto-suave">
            Porcentaje de evaluados con promedio de 13 o menos. Haz clic en un mes para abrirlo.
          </p>
          {evolucion.datos ? (
            <ColumnasImpulso meses={evolucion.datos} periodoActual={periodo.id} alElegir={elegirPeriodo} />
          ) : evolucion.error ? (
            <p className="text-sm text-peligro">{evolucion.error.message}</p>
          ) : (
            <Cargando texto="Cargando evolución" />
          )}
        </section>
      </div>

      {sinRegistro.length > 0 && (
        <div className="tarjeta flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
          <p>
            {sinRegistro.length === 1 ? 'Falta registrar a ' : `Faltan registrar ${sinRegistro.length} estudiantes: `}
            <strong>{sinRegistro.map(nombreCorto).join(', ')}</strong>.
          </p>
          <Link
            to={`../registro?periodo=${periodo.id}`}
            className="inline-flex min-h-10 items-center rounded-full bg-acento px-5 font-semibold text-acento-texto hover:bg-acento-hover"
          >
            Completar registro
          </Link>
        </div>
      )}

      {ranking.length > 0 && (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
          <section className="min-w-0">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold">Ranking de {mes}</h2>
              <Filtros
                etiqueta="Filtrar por zona"
                valor={filtro}
                alCambiar={setFiltro}
                opciones={[
                  { valor: 'TODOS', texto: 'Todos' },
                  { valor: 'DESTACADA', texto: `Destacada ${resumen.DESTACADA}` },
                  { valor: 'AVANCE', texto: `Avance ${resumen.AVANCE}` },
                  { valor: 'IMPULSO', texto: `Impulso ${resumen.IMPULSO}` },
                ]}
              />
            </div>

            <div className="tarjeta overflow-hidden">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-texto-suave">
                  <tr className="border-b border-borde">
                    <th scope="col" className="w-12 py-3.5 pl-4 pr-2 text-center font-semibold sm:w-16">Puesto</th>
                    <th scope="col" className="px-2 py-3.5 font-semibold sm:px-3">Estudiante</th>
                    <th scope="col" className="hidden px-3 py-3.5 text-right font-semibold sm:table-cell">Promedio</th>
                    <th scope="col" className="hidden px-3 py-3.5 text-right font-semibold md:table-cell">Mejora</th>
                    <th scope="col" className="px-2 py-3.5 text-right font-semibold sm:px-3">Índice</th>
                    <th scope="col" className="py-3.5 pl-2 pr-4 font-semibold sm:px-3">Zona</th>
                  </tr>
                </thead>
                <tbody>
                  {filas.map((e) => {
                    const expandido = abierto === e.id;
                    return (
                      <Fragment key={e.id}>
                        <tr className={`border-b border-borde/70 ${expandido ? 'bg-superficie-2' : 'hover:bg-superficie-2/60'}`}>
                          <td className="py-3 pl-4 pr-2 text-center font-bold tabular-nums">{e.puesto}</td>
                          <td className="px-2 py-3 sm:px-3">
                            <button
                              onClick={() => setAbierto(expandido ? null : e.id)}
                              aria-expanded={expandido}
                              className="text-left font-semibold hover:text-acento"
                            >
                              {e.apellidos}, {e.nombres}
                            </button>
                            {e.superacion && (
                              <span className="ml-2 inline-block rounded-full bg-acento-suave px-2 py-0.5 text-xs font-semibold text-acento-suave-texto">
                                Superación
                              </span>
                            )}
                          </td>
                          <td className="hidden px-3 py-3 text-right tabular-nums sm:table-cell">{uno(e.promedio)}</td>
                          <td className="hidden px-3 py-3 text-right tabular-nums text-texto-suave md:table-cell">
                            {formatoMejora(e.mejora)}
                          </td>
                          <td className="px-2 py-3 text-right font-bold tabular-nums sm:px-3">{uno(e.indice)}</td>
                          <td className="py-3 pl-2 pr-4 sm:px-3">
                            <EtiquetaZona zona={e.zona} />
                          </td>
                        </tr>
                        {expandido && (
                          <tr className="border-b border-borde/70 bg-superficie-2">
                            <td />
                            <td colSpan={5} className="px-3 pb-5 pt-1">
                              <Componentes e={e} pesos={pesos} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                  {filas.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-3 py-8 text-center text-texto-suave">
                        Nadie en esta zona este mes.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-texto-suave">
              Toca un nombre para ver cómo se calculó su índice. Índice = {pct(pesos.R)} rendimiento + {pct(pesos.M)} mejora +{' '}
              {pct(pesos.H)} hábitos + {pct(pesos.C)} convivencia.
            </p>
          </section>

          <aside className="space-y-6">
            <section className="tarjeta p-5">
              <h2 className="font-bold">Top 5</h2>
              <p className="mt-0.5 text-xs text-texto-suave">
                Mayor índice con promedio mayor a 13. Reciben reconocimiento y el rol de mentor.
              </p>
              {top5.length === 0 ? (
                <p className="mt-4 text-sm text-texto-suave">Nadie cumple los requisitos este mes.</p>
              ) : (
                <div className="mt-5">
                  <Podio
                    etiqueta={`Podio de ${mes}`}
                    estudiantes={top5.map((e) => ({ id: e.id, nombre: nombreCorto(e), detalle: `Índice ${uno(e.indice)}` }))}
                  />
                  <FilasPuesto
                    desde={4}
                    estudiantes={top5.slice(3).map((e) => ({ id: e.id, nombre: nombreCorto(e), indice: e.indice }))}
                    render={(e) => <span className="font-bold tabular-nums">{uno(e.indice)}</span>}
                  />
                </div>
              )}
            </section>
            <ListaLateral
              titulo="Top mejora"
              descripcion={
                datos.periodoAnterior
                  ? `Los que más subieron su promedio desde ${nombreMes(datos.periodoAnterior)}.`
                  : 'Se calcula desde el segundo mes.'
              }
              items={topMejora}
              vacio="Sin datos del mes anterior para comparar."
              render={(e) => <span className="font-bold tabular-nums text-acento">{formatoMejora(e.mejora)}</span>}
            />
          </aside>
        </div>
      )}
    </div>
  );
}
