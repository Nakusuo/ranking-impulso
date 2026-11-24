import { Link } from 'react-router';
import { useAuth } from '../auth.jsx';
import { CajaError, Cargando, nombreMes, nombreNivel, uno, useApi } from '../components/ui.jsx';

const SEMANAS_DEL_MES = 4;

export default function MisCursos() {
  const { usuario } = useAuth();
  const { datos, error, cargando, recargar } = useApi('/mis-cursos');

  if (cargando) return <Cargando texto="Cargando tus cursos" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { cursos, periodo } = datos;
  const mes = periodo ? nombreMes(periodo).split(' ')[0] : '';
  const pendientes = cursos.filter((c) => c.pruebasMes < SEMANAS_DEL_MES).length;

  return (
    <div className="space-y-8">
      <section className="tarjeta bg-acento-suave p-6 sm:p-8">
        <p className="text-sm font-semibold text-acento-suave-texto">Profesor(a) {usuario.nombre}</p>
        <h1 className="mt-1 text-3xl font-bold text-acento-suave-texto">Mis cursos</h1>
        <p className="mt-2 max-w-2xl text-sm text-acento-suave-texto/80">
          Registra la nota de la prueba semanal de cada curso. Con esas notas se calcula el promedio del mes, el ranking y
          los beneficios de cada estudiante.
          {pendientes > 0 && ` En ${mes} tienes ${pendientes} ${pendientes === 1 ? 'curso' : 'cursos'} con pruebas por registrar.`}
        </p>
      </section>

      {cursos.length === 0 && <p className="text-texto-suave">No tienes cursos asignados.</p>}

      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cursos.map((c) => {
          const completo = c.pruebasMes >= SEMANAS_DEL_MES;
          return (
            <li key={`${c.aulaId}-${c.cursoId}`}>
              <Link
                to={`/cursos/${c.aulaId}/${c.cursoId}?periodo=${periodo.id}`}
                className="tarjeta block p-5 transition-shadow hover:shadow-lg"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-acento">
                      Aula {c.aula}, {nombreNivel(c.nivel).toLowerCase()}
                    </p>
                    <p className="text-lg font-bold leading-snug">{c.curso}</p>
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
                    <span className="text-texto-suave">Pruebas de {mes}</span>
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

                <div className="mt-4 flex items-center justify-between text-sm">
                  <span className="text-texto-suave">
                    Promedio del mes {c.promedioMes != null ? uno(c.promedioMes) : 'sin datos'}
                  </span>
                  <span className="font-semibold text-acento">{completo ? 'Ver pruebas' : 'Registrar prueba'}</span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
