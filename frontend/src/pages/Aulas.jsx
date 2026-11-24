import { Link } from 'react-router';
import { useAuth } from '../auth.jsx';
import { CajaError, Cargando, nombreNivel, useApi } from '../components/ui.jsx';

function TarjetaAula({ aula, mostrarNivel }) {
  return (
    <Link
      to={`/aulas/${aula.id}/ranking`}
      className="block rounded-xl border border-borde bg-superficie p-5 transition-colors hover:border-acento"
    >
      <p className="text-xl font-bold">
        {aula.nombre}
        {mostrarNivel && (
          <span className="text-base font-medium text-texto-suave"> {nombreNivel(aula.nivel).toLowerCase()}</span>
        )}
      </p>
      <p className="mt-3 text-sm text-texto-suave">{aula.total_estudiantes} estudiantes</p>
      <p className="text-sm text-texto-suave">Tutoría: {aula.tutor}</p>
      <p className="mt-4 text-sm font-semibold text-acento">Ver ranking</p>
    </Link>
  );
}

export default function Aulas() {
  const { usuario } = useAuth();
  const { datos: aulas, error, cargando, recargar } = useApi('/aulas');
  const niveles = ['PRIMARIA', 'SECUNDARIA'].filter((n) => aulas?.some((a) => a.nivel === n));

  return (
    <div>
      <h1 className="text-2xl font-bold">{usuario.rol === 'DIRECTOR' ? 'Aulas del colegio' : 'Mis aulas'}</h1>
      <p className="mt-1 text-texto-suave">Elige un aula para ver su ranking o registrar el mes.</p>

      <div className="mt-6">
        {cargando && <Cargando texto="Cargando aulas" />}
        {error && <CajaError error={error} alReintentar={recargar} />}
        {aulas?.length === 0 && <p className="text-texto-suave">No tienes aulas asignadas.</p>}
        {niveles.map((nivel) => (
          <section key={nivel} className="mb-8">
            {niveles.length > 1 && <h2 className="mb-3 text-lg font-semibold">{nombreNivel(nivel)}</h2>}
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {aulas
                .filter((a) => a.nivel === nivel)
                .map((a) => (
                  <li key={a.id}>
                    <TarjetaAula aula={a} mostrarNivel={niveles.length === 1} />
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
