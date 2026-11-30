import { Link } from 'react-router';
import Pendientes from '../../components/Pendientes.jsx';
import { useAuth } from '../../auth.jsx';
import { CajaError, Cargando, iniciales, nombreNivel, useApi } from '../../components/ui.jsx';
import { IconoMensaje } from '../../components/Iconos.jsx';

/** Inicio de la familia: un acceso por cada hijo vinculado. */
export default function InicioFamilia() {
  const { usuario } = useAuth();
  const { datos, error, cargando, recargar } = useApi('/familia/hijos');

  if (cargando && !datos) return <Cargando texto="Cargando a tus hijos" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const sinLeer = datos.reduce((s, h) => s + h.sinLeer, 0);

  return (
    <div className="space-y-6">
      <section className="tarjeta bg-acento-suave p-6 sm:p-8">
        <p className="text-sm font-semibold text-acento-suave-texto">Hola,</p>
        <h1 className="mt-1 text-3xl font-bold text-acento-suave-texto">{usuario.nombre.split(' ')[0]}</h1>
        <p className="mt-2 max-w-2xl text-sm text-acento-suave-texto/80">
          Aquí ves cómo van tus hijos en el colegio: sus notas, su asistencia, su libreta y qué pueden hacer juntos en casa.
        </p>
        {sinLeer > 0 && (
          <Link
            to="/mensajes"
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-acento px-5 text-sm font-semibold text-acento-texto hover:bg-acento-hover"
          >
            <IconoMensaje />
            {sinLeer === 1 ? 'Tienes 1 mensaje sin leer' : `Tienes ${sinLeer} mensajes sin leer`}
          </Link>
        )}
      </section>

      <Pendientes titulo="Para esta semana" />

      {datos.length === 0 ? (
        <p className="tarjeta px-6 py-10 text-center text-sm text-texto-suave">
          Tu cuenta todavía no tiene hijos vinculados. Pide a la dirección del colegio que los agregue.
        </p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {datos.map((h) => (
            <li key={h.id}>
              <Link to={`/familia/${h.id}`} className="tarjeta flex h-full items-center gap-4 p-5 transition-shadow hover:shadow-lg">
                <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-acento text-lg font-bold text-acento-texto">
                  {iniciales(`${h.nombres} ${h.apellidos}`)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-bold">
                    {h.nombres} {h.apellidos}
                  </span>
                  <span className="block text-sm text-texto-suave">
                    {h.aula ? `Aula ${h.aula}, ${nombreNivel(h.nivel).toLowerCase()}. Tutor(a): ${h.tutor ?? 'por asignar'}` : 'Sin aula este año'}
                  </span>
                  <span className="mt-1 block text-sm font-semibold text-acento">Ver su avance</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
