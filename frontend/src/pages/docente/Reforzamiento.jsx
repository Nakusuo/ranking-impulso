import { Link } from 'react-router';
import { CajaError, Cabecera, Cargando, nombreMes, nombreNivel, uno, useApi } from '../../components/ui.jsx';
import { EtiquetaRefuerzo } from './CursoAula.jsx';

export default function Reforzamiento() {
  const { datos, error, cargando, recargar } = useApi('/reforzamiento');

  if (cargando && !datos) return <Cargando texto="Buscando quién necesita refuerzo" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;
  if (!datos.periodo) return <p className="text-texto-suave">No hay un año escolar activo.</p>;

  const { periodo, periodoAnterior, cursos } = datos;
  const mes = nombreMes(periodo).split(' ')[0];
  const total = cursos.reduce((s, c) => s + c.estudiantes.length, 0);

  return (
    <div className="space-y-6">
      <Cabecera
        titulo="Reforzamiento"
        descripcion={`Estudiantes que necesitan apoyo en tus cursos según su promedio de ${mes}: en inicio (C), con 13 o menos, o que bajaron 2 puntos o más${periodoAnterior ? ` desde ${nombreMes(periodoAnterior).split(' ')[0]}` : ''}.`}
      />
      <p role="status" className="rounded-2xl bg-superficie-2 px-4 py-3 text-sm">
        {total === 0
          ? `Nadie necesita reforzamiento en ${mes}.`
          : `${total} ${total === 1 ? 'caso' : 'casos'} en ${cursos.filter((c) => c.estudiantes.length).length} de tus ${cursos.length} cursos.`}
      </p>
      <ul className="grid gap-4 lg:grid-cols-2">
        {cursos.map((c) => (
          <li key={`${c.aulaId}-${c.cursoId}`} className="tarjeta p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-acento">
                  Aula {c.aula}, {nombreNivel(c.nivel).toLowerCase()}
                </p>
                <h2 className="text-lg font-bold">{c.curso}</h2>
              </div>
              <Link
                to={`/cursos/${c.aulaId}/${c.cursoId}/aula`}
                className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-acento hover:bg-superficie-2"
              >
                Ver aula
              </Link>
            </div>
            {c.estudiantes.length === 0 ? (
              <p className="mt-3 text-sm text-texto-suave">Todos van bien ({c.evaluados} con nota).</p>
            ) : (
              <ul className="mt-3 divide-y divide-borde/70">
                {c.estudiantes.map((e) => (
                  <li key={e.id}>
                    <Link
                      to={`/cursos/${c.aulaId}/${c.cursoId}/estudiantes/${e.id}`}
                      className="-mx-2 flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg px-2 py-2 hover:bg-superficie-2"
                    >
                      <span className="min-w-0">
                        <span className="block font-semibold">
                          {e.apellidos}, {e.nombres}
                        </span>
                        <span className="block text-xs text-texto-suave">{e.refuerzo.motivos.join('. ')}</span>
                      </span>
                      <span className="flex items-center gap-3">
                        <span className="text-sm tabular-nums">
                          <span className={`font-semibold ${e.promedio <= 13 ? 'text-peligro' : ''}`}>{uno(e.promedio)}</span>
                          {e.promedioAnterior != null && <span className="text-texto-suave"> antes {uno(e.promedioAnterior)}</span>}
                        </span>
                        <EtiquetaRefuerzo refuerzo={e.refuerzo} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
