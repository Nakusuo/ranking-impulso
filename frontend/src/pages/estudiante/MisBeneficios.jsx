import { CajaError, Cargando, nombreMesTitulo } from '../../components/ui.jsx';
import { ESTADO_META, TIPO_BENEFICIO } from '../../components/secciones.js';
import { ESTILO_META, useMiAvance } from './comun.jsx';

/** Agrupa una lista por mes (más reciente primero). */
function porMes(lista) {
  const grupos = new Map();
  for (const x of lista) {
    const clave = `${x.anio}-${x.mes}`;
    if (!grupos.has(clave)) grupos.set(clave, { anio: x.anio, mes: x.mes, items: [] });
    grupos.get(clave).items.push(x);
  }
  return [...grupos.values()];
}

export default function MisBeneficios() {
  const { datos, error, cargando, recargar } = useMiAvance();
  if (cargando && !datos) return <Cargando texto="Cargando tus beneficios" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { beneficios, metas } = datos;
  const contar = (codigo) => beneficios.filter((b) => b.codigo === codigo).length;
  const insignias = [
    ['INSIGNIA_DESTACADO', 'Destacado'],
    ['INSIGNIA_SUPERACION', 'Superación'],
    ['MENCION_MEJORA', 'Top mejora'],
    ['DIPLOMA_MES', 'Diplomas'],
    ['LECTOR_MES', 'Lector del mes'],
  ].filter(([c]) => contar(c) > 0);
  const logradas = metas.filter((m) => m.estado === 'LOGRADA').length;
  const anuales = beneficios.filter((b) => b.anual);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Beneficios e impulsos</h1>
        <p className="mt-1 max-w-2xl text-sm text-texto-suave">
          Los beneficios los propone el sistema según tu avance y los aprueba tu tutor. Una vez ganados no se quitan. Los impulsos
          son metas cortas para ayudarte a subir.
        </p>
      </div>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="tarjeta p-6">
          <h2 className="font-bold">Mis insignias y reconocimientos</h2>
          {insignias.length === 0 ? (
            <p className="mt-3 text-sm text-texto-suave">Todavía no tienes insignias. Cada mes hay una nueva oportunidad.</p>
          ) : (
            <ul className="mt-4 flex flex-wrap gap-2">
              {insignias.map(([codigo, nombre]) => (
                <li key={codigo} className="rounded-full bg-acento-suave px-4 py-2 text-sm font-semibold text-acento-suave-texto">
                  {nombre} <span className="tabular-nums">x{contar(codigo)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="tarjeta p-6">
          <h2 className="font-bold">Mis impulsos</h2>
          <p className="mt-3 text-sm">
            <strong className="tabular-nums">{logradas}</strong> de <strong className="tabular-nums">{metas.length}</strong> metas
            logradas en el año.
          </p>
          {anuales.length > 0 && (
            <p className="mt-3 rounded-xl bg-acento-suave px-4 py-3 text-sm font-semibold text-acento-suave-texto">
              Ganaste: {anuales.map((b) => b.nombre).join(', ')}.
            </p>
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-lg font-bold">Beneficios ganados</h2>
          {beneficios.length === 0 && <p className="text-sm text-texto-suave">Aún no hay beneficios aprobados.</p>}
          <div className="space-y-4">
            {porMes(beneficios).map((g) => (
              <div key={`${g.anio}-${g.mes}`} className="tarjeta p-5">
                <h3 className="text-sm font-bold text-acento">{nombreMesTitulo(g)}</h3>
                <ul className="mt-2 divide-y divide-borde/70">
                  {g.items.map((b) => (
                    <li key={b.codigo} className="py-2.5">
                      <p className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-semibold">{b.nombre}</span>
                        <span className="rounded-full bg-superficie-2 px-2 py-0.5 text-xs text-texto-suave">{TIPO_BENEFICIO[b.tipo]}</span>
                      </p>
                      <p className="text-xs text-texto-suave">{b.motivo}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-bold">Impulsos por mes</h2>
          {metas.length === 0 && <p className="text-sm text-texto-suave">No has tenido impulsos asignados.</p>}
          <div className="space-y-4">
            {porMes(metas).map((g) => (
              <div key={`${g.anio}-${g.mes}`} className="tarjeta p-5">
                <h3 className="text-sm font-bold text-acento">{nombreMesTitulo(g)}</h3>
                <ul className="mt-2 space-y-2">
                  {g.items.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-3 text-sm">
                      <span>{m.descripcion}</span>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${ESTILO_META[m.estado]}`}>
                        {ESTADO_META[m.estado]}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
