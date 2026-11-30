import { Link } from 'react-router';
import { useAuth } from '../auth.jsx';
import { CajaError, Cargando, nombreMes, nombreNivel, uno, useApi } from '../components/ui.jsx';
import Pendientes from '../components/Pendientes.jsx';

const SEMANAS_DEL_MES = 4;

export default function MisCursos() {
  const { usuario } = useAuth();
  const { datos, error, cargando, recargar } = useApi('/mis-cursos');

  if (cargando) return <Cargando texto="Cargando tus cursos" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { cursos, periodo } = datos;
  const mes = periodo ? nombreMes(periodo).split(' ')[0] : '';
  const pendientes = cursos.filter((c) => c.pruebasMes < SEMANAS_DEL_MES).length; // menos de una evaluación por semana

  return (
    <div className="space-y-8">
      <section className="tarjeta bg-acento-suave p-6 sm:p-8">
        <p className="text-sm font-semibold text-acento-suave-texto">Profesor(a) {usuario.nombre}</p>
        <h1 className="mt-1 text-3xl font-bold text-acento-suave-texto">Mis cursos</h1>
        <p className="mt-2 max-w-2xl text-sm text-acento-suave-texto/80">
          Registra las notas de cada curso: pruebas, tareas, exposiciones y exámenes. Con ellas se calculan el promedio del
          mes, la libreta del bimestre, el ranking y los beneficios de cada estudiante.
          {pendientes > 0 && ` En ${mes} tienes ${pendientes} ${pendientes === 1 ? 'curso' : 'cursos'} con menos de ${SEMANAS_DEL_MES} evaluaciones.`}
        </p>
      </section>

      {/* Si es tutor, sus pendientes ya están en su inicio */}
      {!usuario.esTutor && <Pendientes />}

      {cursos.length === 0 && <p className="text-texto-suave">No tienes cursos asignados.</p>}

      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cursos.map((c) => (
            <li key={`${c.aulaId}-${c.cursoId}`} className="tarjeta flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-acento">
                    Aula {c.aula}, {nombreNivel(c.nivel).toLowerCase()}
                  </p>
                  <h2 className="text-lg font-bold leading-snug">{c.curso}</h2>
                </div>
                {c.priorizado && (
                  <span className="shrink-0 rounded-full bg-acento-suave px-2.5 py-1 text-xs font-semibold text-acento-suave-texto">
                    Priorizado
                  </span>
                )}
              </div>
              <p className="text-sm text-texto-suave">{c.estudiantes} estudiantes</p>

              <div className="mt-4">
                <div className="flex justify-between text-sm">
                  <span className="text-texto-suave">Evaluaciones de {mes}</span>
                  <span className="font-semibold tabular-nums">
                    {c.pruebasMes} de {SEMANAS_DEL_MES}
                  </span>
                </div>
                <div className="mt-2 flex gap-1" aria-hidden>
                  {Array.from({ length: SEMANAS_DEL_MES }, (_, i) => (
                    <span key={i} className={`h-2 flex-1 rounded-full ${i < c.pruebasMes ? 'bg-acento' : 'bg-superficie-2'}`} />
                  ))}
                </div>
              </div>

              <p className="mt-4 text-sm text-texto-suave">
                Promedio del mes {c.promedioMes != null ? uno(c.promedioMes) : 'sin datos'}
              </p>

              <div className="mt-auto flex flex-wrap gap-2 pt-4">
                <Link
                  to={`/cursos/${c.aulaId}/${c.cursoId}`}
                  className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-acento px-4 text-sm font-semibold text-acento-texto hover:bg-acento-hover"
                >
                  Registrar notas
                </Link>
                <Link
                  to={`/cursos/${c.aulaId}/${c.cursoId}/aula`}
                  className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-borde px-4 text-sm font-semibold hover:bg-superficie-2"
                >
                  Ver estudiantes
                </Link>
              </div>
            </li>
        ))}
      </ul>
    </div>
  );
}
