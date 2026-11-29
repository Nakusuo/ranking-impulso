import { NavLink, Outlet, useParams, useSearchParams } from 'react-router';
import { CajaError, Cargando, nombreMesTitulo, nombreNivel, useApi } from '../components/ui.jsx';
import { SECCIONES_AULA } from '../components/secciones.js';

export default function AulaLayout() {
  const { aulaId } = useParams();
  const [params, setParams] = useSearchParams();
  const aula = useApi(`/aulas/${aulaId}`);
  const periodos = useApi(`/periodos?aula=${aulaId}`);

  if (aula.cargando || periodos.cargando) return <Cargando texto="Cargando aula" />;
  if (aula.error || periodos.error) {
    return <CajaError error={aula.error || periodos.error} alReintentar={() => (aula.recargar(), periodos.recargar())} />;
  }

  const lista = periodos.datos;
  const periodo = lista.find((p) => String(p.id) === params.get('periodo')) || lista[0];
  const busqueda = periodo ? `?periodo=${periodo.id}` : '';
  const elegirPeriodo = (id) => setParams({ periodo: String(id) }, { replace: true });
  const soloLectura = aula.datos.anio_estado === 'CERRADO';

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-acento">
            {nombreNivel(aula.datos.nivel)}, año {aula.datos.anio}
          </p>
          <h1 className="text-3xl font-bold">Aula {aula.datos.nombre}</h1>
        </div>
        {lista.length > 0 && (
          <label className="flex items-center gap-3 text-sm">
            <span className="font-semibold text-texto-suave">Mes</span>
            <select
              value={periodo.id}
              onChange={(e) => elegirPeriodo(e.target.value)}
              className="min-h-11 rounded-full border-0 bg-superficie pl-4 pr-10 text-base font-semibold shadow-tarjeta"
            >
              {lista.map((p) => (
                <option key={p.id} value={p.id}>
                  {nombreMesTitulo(p)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {/* En celular y tablet las secciones van aquí; en escritorio están en el menú lateral */}
      <nav aria-label="Secciones del aula" className="mt-5 flex gap-1 overflow-x-auto rounded-full bg-superficie p-1 shadow-tarjeta lg:hidden">
        {SECCIONES_AULA.map((s) => (
          <NavLink
            key={s.ruta}
            to={`${s.ruta}${busqueda}`}
            className={({ isActive }) =>
              `flex-1 whitespace-nowrap rounded-full px-4 py-2 text-center text-sm font-semibold ${
                isActive ? 'bg-acento text-acento-texto' : 'text-texto-suave'
              }`
            }
          >
            {s.texto}
          </NavLink>
        ))}
      </nav>

      {soloLectura && (
        <p role="status" className="mt-5 rounded-2xl bg-superficie-2 px-4 py-3 text-sm text-texto-suave">
          El año escolar {aula.datos.anio} ya cerró: puedes consultar sus notas, ranking y beneficios, pero ya no modificarlos.
        </p>
      )}

      <div className="mt-6">
        {periodo ? (
          <Outlet context={{ aula: aula.datos, periodo, elegirPeriodo, soloLectura }} />
        ) : (
          <p className="text-texto-suave">Todavía no hay meses creados.</p>
        )}
      </div>
    </div>
  );
}
