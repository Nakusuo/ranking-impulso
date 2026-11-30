import { Link, useSearchParams } from 'react-router';
import { useAuth } from '../auth.jsx';
import { esDireccion } from '../components/secciones.js';
import Pendientes from '../components/Pendientes.jsx';
import { CajaError, Cargando, nombreMes, nombreNivel, uno, useApi } from '../components/ui.jsx';
import { IconoApoyo, IconoEstudiantes, IconoPromedio, IconoRegistro } from '../components/Iconos.jsx';

function saludo() {
  const h = new Date().getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

function Indicador({ Icono, etiqueta, valor, detalle }) {
  return (
    <div className="tarjeta flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:gap-4 sm:p-5">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-acento-suave text-acento-suave-texto">
        <Icono />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-texto-suave">{etiqueta}</p>
        <p className="mt-0.5 text-2xl font-bold tabular-nums">{valor}</p>
        <p className="mt-0.5 text-xs text-texto-suave">{detalle}</p>
      </div>
    </div>
  );
}

function TarjetaAula({ aula }) {
  const pct = aula.registrados ? Math.round((aula.en_impulso / aula.registrados) * 100) : 0;
  const pendientes = aula.total_estudiantes - aula.registrados;
  return (
    <Link to={`/aulas/${aula.id}/ranking`} className="tarjeta block p-5 transition-shadow hover:shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xl font-bold">Aula {aula.nombre}</p>
          <p className="text-sm text-texto-suave">Tutoría: {aula.tutor}</p>
        </div>
        <span className="rounded-full bg-superficie-2 px-3 py-1 text-xs font-semibold tabular-nums">
          {aula.total_estudiantes} estudiantes
        </span>
      </div>

      <div className="mt-5">
        <div className="flex justify-between text-sm">
          <span className="text-texto-suave">En Zona Impulso</span>
          <span className="font-semibold tabular-nums">
            {aula.en_impulso} de {aula.registrados}
          </span>
        </div>
        <div className="mt-2 h-2 rounded-full bg-superficie-2" aria-hidden>
          <div className="h-full rounded-full bg-zona-avance" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-superficie-2 px-3 py-2">
          <dt className="text-xs text-texto-suave">Promedio del mes</dt>
          <dd className="font-semibold tabular-nums">{aula.promedio != null ? uno(aula.promedio) : 'Sin datos'}</dd>
        </div>
        <div className="rounded-xl bg-superficie-2 px-3 py-2">
          <dt className="text-xs text-texto-suave">Hábitos por registrar</dt>
          <dd className="font-semibold tabular-nums">{pendientes === 0 ? 'Completo' : pendientes}</dd>
        </div>
      </dl>
      <p className="mt-4 text-sm font-semibold text-acento">Ver ranking</p>
    </Link>
  );
}

export default function Inicio() {
  const { usuario } = useAuth();
  const [params, setParams] = useSearchParams();
  const esDirector = esDireccion(usuario);
  const anioElegido = params.get('anio');
  const { datos, error, cargando, recargar } = useApi(anioElegido ? `/aulas?anio=${anioElegido}` : '/aulas');
  // La dirección puede revisar años anteriores (solo lectura)
  const anios = useApi(usuario.rol === 'DIRECTOR' ? '/admin/anios' : null);

  if (cargando && !datos) return <Cargando texto="Cargando resumen" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { aulas, periodo, anio } = datos;
  if (!anio) {
    return (
      <p className="text-texto-suave">
        Todavía no hay un año escolar en curso.
        {esDirector && (
          <>
            {' '}
            Créalo en{' '}
            <Link to="/admin/colegio" className="font-semibold text-acento hover:underline">
              Colegio y año
            </Link>
            .
          </>
        )}
      </p>
    );
  }
  const consultables = (anios.datos ?? []).filter((a) => a.estado !== 'PREPARACION');
  const totalEst = aulas.reduce((s, a) => s + a.total_estudiantes, 0);
  const registrados = aulas.reduce((s, a) => s + a.registrados, 0);
  const enImpulso = aulas.reduce((s, a) => s + a.en_impulso, 0);
  const sumaPromedios = aulas.reduce((s, a) => s + (a.promedio ?? 0) * a.registrados, 0);
  const promedio = registrados ? sumaPromedios / registrados : null;
  const niveles = ['PRIMARIA', 'SECUNDARIA'].filter((n) => aulas.some((a) => a.nivel === n));
  const mes = periodo ? nombreMes(periodo) : '';
  const conPendientes = periodo && aulas.find((a) => a.registrados < a.total_estudiantes);

  return (
    <div className="space-y-8">
      <section className="tarjeta flex flex-wrap items-end justify-between gap-6 overflow-hidden bg-acento-suave p-6 sm:p-8">
        <div>
          <p className="text-sm font-semibold text-acento-suave-texto">{saludo()},</p>
          <h1 className="mt-1 text-3xl font-bold text-acento-suave-texto">{usuario.nombre.split(' ')[0]}</h1>
          <p className="mt-2 max-w-xl text-sm text-acento-suave-texto/80">
            {esDirector
              ? `Resumen ${usuario.rol === 'SUBDIRECTOR' ? `de ${nombreNivel(usuario.nivel).toLowerCase()}` : 'del colegio'} en ${mes}: ${aulas.length} aulas.${anio.estado === 'CERRADO' ? ` El año ${anio.anio} ya cerró.` : ''}`
              : `Resumen de ${aulas.length === 1 ? 'tu aula' : 'tus aulas'} en ${mes}.`}
          </p>
        </div>
        {esDirector && anio.estado !== 'CERRADO' && (
          <Link
            to="/panel"
            className="inline-flex min-h-11 items-center rounded-full bg-acento px-5 text-sm font-semibold text-acento-texto hover:bg-acento-hover"
          >
            {usuario.rol === 'SUBDIRECTOR' ? `Ver panel de ${nombreNivel(usuario.nivel).toLowerCase()}` : 'Ver panel del colegio'}
          </Link>
        )}
        {esDirector && consultables.length > 1 && (
          <label className="flex items-center gap-3 text-sm">
            <span className="font-semibold text-acento-suave-texto">Año</span>
            <select
              value={anio.id}
              onChange={(e) => setParams(e.target.value === String(consultables[0].id) ? {} : { anio: e.target.value }, { replace: true })}
              className="min-h-11 rounded-full border-0 bg-superficie pl-4 pr-10 text-base font-semibold shadow-tarjeta"
            >
              {consultables.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.anio}
                </option>
              ))}
            </select>
          </label>
        )}
        {!esDirector && aulas.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {conPendientes && (
              <Link
                to={`/aulas/${conPendientes.id}/registro?periodo=${periodo.id}`}
                className="inline-flex min-h-11 items-center rounded-full bg-superficie px-5 text-sm font-semibold text-acento-suave-texto hover:bg-superficie-2"
              >
                Registrar hábitos de {mes.split(' ')[0]}
              </Link>
            )}
            <Link
              to={`/aulas/${aulas[0].id}/beneficios?periodo=${periodo.id}`}
              className="inline-flex min-h-11 items-center rounded-full bg-acento px-5 text-sm font-semibold text-acento-texto hover:bg-acento-hover"
            >
              Revisar beneficios
            </Link>
          </div>
        )}
      </section>

      {anio.estado === 'ACTIVO' && <Pendientes />}

      <section aria-label={`Indicadores de ${mes}`} className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Indicador Icono={IconoEstudiantes} etiqueta="Estudiantes" valor={totalEst} detalle={`${aulas.length} ${aulas.length === 1 ? 'aula' : 'aulas'}`} />
        <Indicador
          Icono={IconoRegistro}
          etiqueta={`Hábitos de ${mes.split(' ')[0]}`}
          valor={`${registrados} de ${totalEst}`}
          detalle={totalEst - registrados ? `${totalEst - registrados} pendientes` : 'Completo'}
        />
        <Indicador
          Icono={IconoPromedio}
          etiqueta="Promedio general"
          valor={promedio != null ? uno(promedio) : 'Sin datos'}
          detalle="Escala de 0 a 20"
        />
        <Indicador
          Icono={IconoApoyo}
          etiqueta="En Zona Impulso"
          valor={enImpulso}
          detalle={registrados ? `${Math.round((enImpulso / registrados) * 100)} % de los evaluados, con plan de apoyo` : 'Sin datos'}
        />
      </section>

      {aulas.length === 0 && <p className="text-texto-suave">No tienes aulas asignadas.</p>}
      {niveles.map((nivel) => (
        <section key={nivel}>
          <h2 className="mb-4 text-lg font-bold">
            {esDirector ? nombreNivel(nivel) : aulas.length === 1 ? 'Mi aula' : `Mis aulas de ${nombreNivel(nivel).toLowerCase()}`}
          </h2>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {aulas
              .filter((a) => a.nivel === nivel)
              .map((a) => (
                <li key={a.id}>
                  <TarjetaAula aula={a} />
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
