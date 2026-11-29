import { useSearchParams } from 'react-router';
import { Boton, CajaError, Cargando, Filtros, nombreNivel, uno, useApi } from '../../components/ui.jsx';
import { claseLiteral, mesesTramo, nombreTramo } from '../../components/calificacion.js';
import { IconoImprimir } from '../../components/Iconos.jsx';

export default function MiLibreta() {
  return <VistaLibreta ruta="/mi-libreta" titulo="Mi libreta" />;
}

/**
 * Libreta de un estudiante en un bimestre. La usan el estudiante (/mi-libreta) y su familia.
 * "Descargar PDF" abre la ventana de impresión del navegador: ahí se elige "Guardar como PDF".
 */
export function VistaLibreta({ ruta, titulo, antes = null, paraFamilia = false }) {
  const [params, setParams] = useSearchParams();
  const tramoElegido = params.get('tramo');
  const { datos, error, cargando, recargar } = useApi(`${ruta}${tramoElegido ? `?tramo=${tramoElegido}` : ''}`);

  if (cargando && !datos) return <Cargando texto="Cargando la libreta" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { estudiante, aula, tramos, tramo, escala, cursos, asistencia } = datos;
  const conNota = cursos.filter((c) => c.literal);

  return (
    <div className="space-y-6">
      {antes}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-acento">
            Aula {aula.nombre}, {nombreNivel(aula.nivel).toLowerCase()}
          </p>
          <h1 className="text-3xl font-bold">{titulo}</h1>
          <p className="mt-1 text-sm text-texto-suave">
            {estudiante.nombres} {estudiante.apellidos}, código {estudiante.codigo}. Tutor(a): {aula.tutor ?? 'por asignar'}.
          </p>
        </div>
        <Boton onClick={() => window.print()} className="print:hidden">
          <IconoImprimir />
          Descargar PDF
        </Boton>
      </div>

      <div className="print:hidden">
      <Filtros
        etiqueta="Bimestre o trimestre"
        valor={tramo.numero}
        alCambiar={(n) => setParams({ tramo: String(n) }, { replace: true })}
        opciones={tramos.map((t) => ({ valor: t.numero, texto: nombreTramo(t) }))}
      />
      </div>

      <p className="text-sm text-texto-suave">
        {nombreTramo(tramo)}, de {mesesTramo(tramo)}.{' '}
        {tramo.cerrado ? `Ya cerró: estas son ${paraFamilia ? 'sus' : 'tus'} notas finales.` : `Todavía está en curso: ${paraFamilia ? 'sus' : 'tus'} notas pueden cambiar.`}
      </p>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] print:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="tarjeta overflow-hidden">
          <table className="w-full text-sm">
            <caption className="sr-only">Calificativo de cada curso en el {nombreTramo(tramo).toLowerCase()}</caption>
            <thead className="text-left text-xs text-texto-suave">
              <tr className="border-b border-borde">
                <th scope="col" className="px-5 py-3.5 font-semibold">Curso</th>
                <th scope="col" className="px-3 py-3.5 text-right font-semibold">Promedio</th>
                <th scope="col" className="px-5 py-3.5 text-center font-semibold">Letra</th>
              </tr>
            </thead>
            <tbody>
              {cursos.map((c) => (
                <tr key={c.id} className="border-b border-borde/70 last:border-0">
                  <td className="px-5 py-3">
                    <span className="font-semibold">{c.nombre}</span>
                    {c.docente && <span className="block text-xs text-texto-suave">{c.docente}</span>}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{c.promedio != null ? uno(c.promedio) : <span className="text-texto-suave">Sin notas</span>}</td>
                  <td className="px-5 py-3 text-center">
                    {c.literal && <span className={`inline-block min-w-10 rounded-full px-2.5 py-1 text-sm font-bold ${claseLiteral(c.literal)}`}>{c.literal}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <div className="space-y-6">
          <section className="tarjeta p-6">
            <h2 className="font-bold">Qué significa cada letra</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              {escala.map((e, i) => (
                <div key={e.letra} className="flex items-center gap-3">
                  <dt>
                    <span className={`inline-block min-w-10 rounded-full px-2.5 py-1 text-center text-sm font-bold ${claseLiteral(e.letra)}`}>{e.letra}</span>
                  </dt>
                  <dd>
                    <span className="font-medium">{e.nombre}</span>
                    <span className="block text-xs text-texto-suave">
                      De {e.desde} a {i === 0 ? 20 : escala[i - 1].desde - 1}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
            {conNota.length > 0 && (
              <p className="mt-4 text-xs text-texto-suave">
                {paraFamilia ? 'Tiene' : 'Tienes'} {conNota.filter((c) => c.literal === 'AD' || c.literal === 'A').length} de {conNota.length} cursos con A o AD.
              </p>
            )}
          </section>

          <section className="tarjeta p-6">
            <h2 className="font-bold">{paraFamilia ? 'Asistencia' : 'Mi asistencia'} del {nombreTramo(tramo).toLowerCase()}</h2>
            {asistencia ? (
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                {[
                  ['Asistencia', `${asistencia.asistenciaPct} %`],
                  ['Días registrados', asistencia.dias],
                  ['Faltas', asistencia.faltas],
                  ['Tardanzas', asistencia.tardes],
                ].map(([t, v]) => (
                  <div key={t} className="rounded-xl bg-superficie-2 px-4 py-3">
                    <dt className="text-xs text-texto-suave">{t}</dt>
                    <dd className="text-lg font-bold tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-3 text-sm text-texto-suave">Todavía no hay asistencia diaria registrada en este periodo.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
