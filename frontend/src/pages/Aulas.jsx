import { Link } from 'react-router';
import { useAuth } from '../auth.jsx';
import { CajaError, Cargando, nombreNivel, useApi } from '../components/ui.jsx';

export default function Aulas() {
  const { usuario } = useAuth();
  const { datos: aulas, error, cargando, recargar } = useApi('/aulas');

  return (
    <div>
      <h1 className="text-2xl font-bold">{usuario.rol === 'DIRECTOR' ? 'Aulas del colegio' : 'Mis aulas'}</h1>
      <p className="mt-1 text-texto-suave">Elige un aula para ver su ranking o registrar el mes.</p>

      <div className="mt-6">
        {cargando && <Cargando texto="Cargando aulas" />}
        {error && <CajaError error={error} alReintentar={recargar} />}
        {aulas?.length === 0 && <p className="text-texto-suave">No tienes aulas asignadas.</p>}
        {aulas?.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {aulas.map((a) => (
              <li key={a.id}>
                <Link
                  to={`/aulas/${a.id}/ranking`}
                  className="block rounded-xl border border-borde bg-superficie p-5 transition-colors hover:border-acento"
                >
                  <p className="text-sm text-texto-suave">{nombreNivel(a.nivel)}</p>
                  <p className="mt-1 text-xl font-bold">{a.nombre}</p>
                  <p className="mt-3 text-sm text-texto-suave">
                    {a.total_estudiantes} estudiantes, tutor(a) {a.tutor}
                  </p>
                  <p className="mt-4 text-sm font-semibold text-acento">Ver ranking</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
