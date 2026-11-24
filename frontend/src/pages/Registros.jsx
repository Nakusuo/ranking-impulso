import { useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import { Boton, CajaError, Cargando, Modal, nombreMes, useApi } from '../components/ui.jsx';
import RegistroForm from './RegistroForm.jsx';

export default function Registros() {
  const { aula, periodo } = useOutletContext();
  const registros = useApi(`/aulas/${aula.id}/registros?periodo=${periodo.id}`);
  const cursos = useApi(`/cursos?nivel=${aula.nivel}`);
  const [editando, setEditando] = useState(null); // estudiante abierto en el formulario
  const [filtro, setFiltro] = useState('TODOS');

  if ((registros.cargando && !registros.datos) || cursos.cargando) return <Cargando texto="Cargando registros" />;
  if (registros.error || cursos.error) {
    return <CajaError error={registros.error || cursos.error} alReintentar={() => (registros.recargar(), cursos.recargar())} />;
  }

  const estudiantes = registros.datos.estudiantes;
  const hechos = estudiantes.filter((e) => e.registro).length;
  const visibles =
    filtro === 'PENDIENTES' ? estudiantes.filter((e) => !e.registro) : estudiantes;

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-borde bg-superficie p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">Registro de {nombreMes(periodo)}</h2>
          <p className="text-sm text-texto-suave">
            {hechos} de {estudiantes.length} estudiantes registrados
          </p>
        </div>
        <div
          className="mt-3 h-2 rounded-full bg-superficie-2"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={estudiantes.length}
          aria-valuenow={hechos}
          aria-label="Avance del registro"
        >
          <div
            className="h-full rounded-full bg-acento"
            style={{ width: `${estudiantes.length ? (hechos / estudiantes.length) * 100 : 0}%` }}
          />
        </div>
        <p className="mt-3 text-xs text-texto-suave">
          Cada registro guarda las notas, los hábitos y la convivencia del mes. Al guardar, el ranking se recalcula.{' '}
          <Link to={`../ranking?periodo=${periodo.id}`} className="font-semibold text-acento hover:underline">
            Ver ranking
          </Link>
        </p>
      </section>

      <div role="group" aria-label="Filtrar estudiantes" className="flex gap-2">
        {[
          ['TODOS', `Todos (${estudiantes.length})`],
          ['PENDIENTES', `Pendientes (${estudiantes.length - hechos})`],
        ].map(([valor, texto]) => (
          <button
            key={valor}
            onClick={() => setFiltro(valor)}
            aria-pressed={filtro === valor}
            className={`min-h-9 rounded-full border px-3.5 text-sm font-medium ${
              filtro === valor
                ? 'border-acento bg-acento-suave text-acento-suave-texto'
                : 'border-borde bg-superficie text-texto-suave hover:text-texto'
            }`}
          >
            {texto}
          </button>
        ))}
      </div>

      {estudiantes.length === 0 ? (
        <p className="text-texto-suave">
          El aula no tiene estudiantes. Agrégalos en la pestaña{' '}
          <Link to={`../estudiantes?periodo=${periodo.id}`} className="font-semibold text-acento hover:underline">
            Estudiantes
          </Link>
          .
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-borde bg-superficie">
          <table className="w-full text-sm">
            <thead className="bg-superficie-2 text-left text-xs uppercase tracking-wide text-texto-suave">
              <tr>
                <th scope="col" className="px-3 py-2.5">Estudiante</th>
                <th scope="col" className="hidden px-3 py-2.5 sm:table-cell">Código</th>
                <th scope="col" className="px-3 py-2.5">Estado</th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  <span className="sr-only">Acción</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((e) => (
                <tr key={e.id} className="border-t border-borde">
                  <td className="px-3 py-3 font-medium">
                    {e.apellidos}, {e.nombres}
                  </td>
                  <td className="hidden px-3 py-3 text-texto-suave sm:table-cell">{e.codigo}</td>
                  <td className="px-3 py-3">
                    {e.registro ? (
                      <span className="text-texto">Registrado, {e.registro.notas.length} notas</span>
                    ) : (
                      <span className="font-semibold text-texto-suave">Pendiente</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Boton variante={e.registro ? 'secundario' : 'primario'} onClick={() => setEditando(e)}>
                      {e.registro ? 'Editar' : 'Registrar'}
                    </Boton>
                  </td>
                </tr>
              ))}
              {visibles.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-3 py-6 text-center text-texto-suave">
                    Todos los estudiantes tienen su registro de este mes.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        abierto={!!editando}
        alCerrar={() => setEditando(null)}
        titulo={editando ? `${editando.nombres} ${editando.apellidos}, ${nombreMes(periodo)}` : ''}
        ancho="max-w-2xl"
      >
        {editando && (
          <RegistroForm
            key={editando.id}
            estudiante={editando}
            periodo={periodo}
            cursos={cursos.datos}
            alCerrar={() => setEditando(null)}
            alGuardar={() => {
              setEditando(null);
              registros.recargar();
            }}
          />
        )}
      </Modal>
    </div>
  );
}
