import { Link, NavLink, Outlet, useParams, useSearchParams } from 'react-router';
import { CajaError, Cargando, nombreMesTitulo, nombreNivel, useApi } from '../components/ui.jsx';

const PESTANAS = [
  { ruta: 'ranking', texto: 'Ranking' },
  { ruta: 'registro', texto: 'Registro del mes' },
  { ruta: 'estudiantes', texto: 'Estudiantes' },
];

export default function AulaLayout() {
  const { aulaId } = useParams();
  const [params, setParams] = useSearchParams();
  const aula = useApi(`/aulas/${aulaId}`);
  const periodos = useApi('/periodos');

  if (aula.cargando || periodos.cargando) return <Cargando texto="Cargando aula" />;
  if (aula.error || periodos.error) {
    return <CajaError error={aula.error || periodos.error} alReintentar={() => (aula.recargar(), periodos.recargar())} />;
  }

  const lista = periodos.datos;
  const periodo = lista.find((p) => String(p.id) === params.get('periodo')) || lista[0];
  const busqueda = periodo ? `?periodo=${periodo.id}` : '';

  return (
    <div>
      <Link to="/" className="text-sm font-medium text-texto-suave hover:text-texto">
        Volver a aulas
      </Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-texto-suave">{nombreNivel(aula.datos.nivel)}</p>
          <h1 className="text-2xl font-bold">Aula {aula.datos.nombre}</h1>
        </div>
        {lista.length > 0 && (
          <label className="text-sm">
            <span className="mb-1 block font-medium">Mes</span>
            <select
              value={periodo.id}
              onChange={(e) => setParams({ periodo: e.target.value }, { replace: true })}
              className="min-h-10 rounded-lg border border-borde bg-superficie px-3 text-base"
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

      <nav aria-label="Secciones del aula" className="mt-5 flex gap-1 overflow-x-auto border-b border-borde">
        {PESTANAS.map((p) => (
          <NavLink
            key={p.ruta}
            to={`${p.ruta}${busqueda}`}
            className={({ isActive }) =>
              `-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-semibold ${
                isActive ? 'border-acento text-texto' : 'border-transparent text-texto-suave hover:text-texto'
              }`
            }
          >
            {p.texto}
          </NavLink>
        ))}
      </nav>

      <div className="mt-6">
        {periodo ? (
          <Outlet context={{ aula: aula.datos, periodo }} />
        ) : (
          <p className="text-texto-suave">Todavía no hay meses creados.</p>
        )}
      </div>
    </div>
  );
}
