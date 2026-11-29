import { Link, useOutletContext } from 'react-router';
import { CajaError, Cargando, cursoCorto, nombreMes, uno, useApi } from '../components/ui.jsx';

/** Color del texto según la nota: rojo si es 10 o menos. Siempre va el número escrito. */
const claseNota = (n) => (n == null ? 'text-texto-suave' : n <= 10 ? 'font-bold text-peligro' : '');

export default function Notas() {
  const { aula, periodo } = useOutletContext();
  const { datos, error, cargando, recargar } = useApi(`/aulas/${aula.id}/notas?periodo=${periodo.id}`);

  if (cargando && !datos) return <Cargando texto="Cargando notas" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { cursos, estudiantes } = datos;
  const promedioCurso = (cursoId) => {
    const ns = estudiantes.map((e) => e.notas[cursoId]?.nota).filter((n) => n != null);
    return ns.length ? ns.reduce((s, n) => s + n, 0) / ns.length : null;
  };

  return (
    <div className="space-y-5">
      <section className="tarjeta p-6">
        <h2 className="font-bold">Notas de {nombreMes(periodo)}</h2>
        <p className="mt-1 text-sm text-texto-suave">
          Cada celda es el promedio del curso en el mes: pruebas, tareas, exposiciones y exámenes, combinados según el peso de
          cada tipo. Las registra el profesor de cada curso; los cursos priorizados valen doble en el promedio general. En
          rojo, promedios de 10 o menos.
        </p>
      </section>

      <div className="tarjeta overflow-x-auto">
        <table className="w-full min-w-max text-sm">
          <thead className="text-xs text-texto-suave">
            <tr className="border-b border-borde">
              <th scope="col" className="sticky left-0 z-10 bg-superficie py-3 pl-5 pr-3 text-left font-semibold">
                Estudiante
              </th>
              {cursos.map((c) => (
                <th key={c.id} scope="col" className="px-3 py-3 text-right align-bottom font-semibold">
                  <Link
                    to={`/cursos/${aula.id}/${c.id}?mes=${periodo.mes}&desde=notas`}
                    title={`${c.nombre}. Profesor(a): ${c.docente ?? 'sin asignar'}. Ver su registro de notas`}
                    className="block hover:text-acento"
                  >
                    <span className="block text-texto">
                      {cursoCorto(c.nombre)}
                      {c.priorizado && <span className="text-acento"> x2</span>}
                    </span>
                    <span className="block font-normal">
                      {c.pruebas.length} {c.pruebas.length === 1 ? 'evaluación' : 'evaluaciones'}
                    </span>
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {estudiantes.map((e) => (
              <tr key={e.id} className="border-b border-borde/70 hover:bg-superficie-2/60">
                <th scope="row" className="sticky left-0 bg-superficie py-2.5 pl-5 pr-3 text-left font-semibold">
                  {e.apellidos}, {e.nombres}
                </th>
                {cursos.map((c) => {
                  const n = e.notas[c.id];
                  return (
                    <td
                      key={c.id}
                      className={`px-3 py-2.5 text-right tabular-nums ${claseNota(n?.nota)}`}
                      title={n ? `${n.pruebas} ${n.pruebas === 1 ? 'nota' : 'notas'}` : 'Sin notas este mes'}
                    >
                      {n ? uno(n.nota) : 'Sin nota'}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-superficie-2">
              <th scope="row" className="sticky left-0 bg-superficie-2 py-3 pl-5 pr-3 text-left font-bold">
                Promedio del aula
              </th>
              {cursos.map((c) => {
                const p = promedioCurso(c.id);
                return (
                  <td key={c.id} className="px-3 py-3 text-right font-bold tabular-nums">
                    {p != null ? uno(p) : 'Sin datos'}
                  </td>
                );
              })}
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="text-xs text-texto-suave">Toca el nombre de un curso para abrir su registro de notas del bimestre.</p>
    </div>
  );
}
