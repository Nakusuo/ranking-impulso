import { CajaError, Cargando, fechaCorta, nombreMes, uno } from '../../components/ui.jsx';
import { SelectorMes, useMiAvance } from './comun.jsx';

export default function MisNotas() {
  const { datos, error, cargando, recargar, elegirPeriodo } = useMiAvance();
  if (cargando && !datos) return <Cargando texto="Cargando tus notas" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { periodo, periodos, notasPorCurso, actual } = datos;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Mis notas</h1>
          <p className="mt-1 text-sm text-texto-suave">
            Tus evaluaciones de {nombreMes(periodo)}: pruebas, tareas, exposiciones y exámenes.{' '}
            {actual && `Tu promedio del mes es ${uno(actual.promedio)} (los cursos priorizados valen doble).`}
          </p>
        </div>
        <SelectorMes periodos={periodos} periodo={periodo} alElegir={elegirPeriodo} />
      </div>

      {notasPorCurso.length === 0 && <p className="tarjeta px-6 py-10 text-center text-sm text-texto-suave">Aún no hay evaluaciones este mes.</p>}

      <ul className="grid gap-4 md:grid-cols-2">
        {notasPorCurso.map((c) => (
          <li key={c.cursoId} className="tarjeta p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-bold leading-snug">{c.curso}</h2>
                {c.priorizado && <p className="text-xs font-semibold text-acento">Priorizado, vale doble</p>}
                <p className="text-xs text-texto-suave">Cada tipo de evaluación pesa distinto en el promedio.</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-texto-suave">Promedio</p>
                <p className={`text-xl font-bold tabular-nums ${c.promedio != null && c.promedio <= 10 ? 'text-peligro' : ''}`}>
                  {c.promedio != null ? uno(c.promedio) : 'Sin nota'}
                </p>
              </div>
            </div>
            <table className="mt-3 w-full text-sm">
              <caption className="sr-only">Evaluaciones de {c.curso}</caption>
              <thead className="text-left text-xs text-texto-suave">
                <tr className="border-b border-borde">
                  <th scope="col" className="py-2 pr-2 font-semibold">Evaluación</th>
                  <th scope="col" className="px-2 py-2 font-semibold">Tema</th>
                  <th scope="col" className="py-2 pl-2 text-right font-semibold">Nota</th>
                </tr>
              </thead>
              <tbody>
                {c.pruebas.map((p, i) => (
                  <tr key={i} className="border-b border-borde/60 last:border-0">
                    <td className="py-2 pr-2 whitespace-nowrap">
                      {p.tipo}
                      <span className="block text-xs text-texto-suave">{fechaCorta(p.fecha)}</span>
                    </td>
                    <td className="px-2 py-2 text-texto-suave">{p.tema}</td>
                    <td className={`py-2 pl-2 text-right font-semibold tabular-nums ${p.nota != null && p.nota <= 10 ? 'text-peligro' : ''}`}>
                      {p.nota ?? 'No rindió'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </li>
        ))}
      </ul>
    </div>
  );
}
