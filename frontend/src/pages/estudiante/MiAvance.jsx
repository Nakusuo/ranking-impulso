import { Link } from 'react-router';
import Pendientes from '../../components/Pendientes.jsx';
import TarjetaMentoria from '../../components/Mentoria.jsx';
import { CajaError, Cargando, ZONAS, iniciales, nombreMes, uno } from '../../components/ui.jsx';
import { FilasPuesto, Podio } from '../../components/Podio.jsx';
import { ColumnasPromedio } from '../../components/Graficos.jsx';
import { ESTADO_META } from '../../components/secciones.js';
import { ESTILO_META, SelectorMes, useMiAvance } from './comun.jsx';

const pct = (n) => `${Math.round(n * 100)} %`;

/** Mensaje según la zona: siempre en positivo, la zona es para saber qué apoyo recibe. */
function mensajeZona(zona, tutor) {
  if (zona === 'DESTACADA') return 'Estás en la Zona Destacada de tu aula. Puedes ser mentor de un compañero este mes.';
  if (zona === 'AVANCE') return 'Estás en la Zona Avance: vas bien. Sigue cumpliendo tus metas para subir.';
  if (zona === 'IMPULSO') return `Estás en tu ruta Impulso: ${tutor} te acompaña con metas cortas para superar el 13.`;
  return 'Este mes aún no tienes tu evaluación completa.';
}

/** Un dato dentro de la franja "Mi posición" (fondo de acento, texto blanco). */
function Dato({ etiqueta, valor, detalle }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-acento-texto/80">{etiqueta}</dt>
      <dd className="text-xl font-bold tabular-nums">{valor}</dd>
      {detalle && <dd className="text-xs text-acento-texto/80">{detalle}</dd>}
    </div>
  );
}

export default function MiAvance() {
  const { datos, error, cargando, recargar, elegirPeriodo } = useMiAvance();
  if (cargando && !datos) return <Cargando texto="Cargando tu avance" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { estudiante, aula, periodo, periodos, actual, evolucion, metas, beneficios, top5, topMejora, habitos, muestraPuesto } = datos;
  const mes = nombreMes(periodo);
  const metasMes = metas.filter((m) => m.periodoId === periodo.id);
  const beneficiosMes = beneficios.filter((b) => b.mes === periodo.mes && b.anio === periodo.anio);

  return (
    <div className="space-y-6">
      <section className="tarjeta flex flex-wrap items-end justify-between gap-6 bg-acento-suave p-6 sm:p-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-acento-suave-texto">
            Aula {aula.nombre}, {aula.nivel === 'PRIMARIA' ? 'primaria' : 'secundaria'}
          </p>
          <h1 className="mt-1 text-3xl font-bold text-acento-suave-texto">Hola, {estudiante.nombres}</h1>
          <p className="mt-2 text-sm text-acento-suave-texto/80">{mensajeZona(actual?.zona, aula.tutor)}</p>
        </div>
        <SelectorMes periodos={periodos} periodo={periodo} alElegir={elegirPeriodo} />
      </section>

      <Pendientes titulo="Para este mes" />

      <section
        aria-label={`Tu posición en ${mes}`}
        className="tarjeta flex flex-col gap-5 bg-acento p-5 text-acento-texto sm:flex-row sm:items-center sm:gap-8 sm:p-6"
      >
        <div className="flex items-center gap-3">
          <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-acento-suave text-lg font-bold text-acento-suave-texto">
            {iniciales(`${estudiante.nombres} ${estudiante.apellidos}`)}
          </span>
          <div>
            <p className="font-bold leading-tight">{estudiante.nombres}</p>
            <p className="text-sm text-acento-texto/80">{mes}</p>
          </div>
        </div>
        <dl className="grid flex-1 grid-cols-2 gap-4 lg:grid-cols-4">
          <Dato
            etiqueta="Zona"
            valor={actual ? ZONAS[actual.zona].nombre : 'Sin evaluar'}
            detalle={actual?.superacion ? 'Saliste de la Zona Impulso' : null}
          />
          <Dato
            etiqueta="Promedio"
            valor={actual ? uno(actual.promedio) : 'Sin datos'}
            detalle={actual?.mejora != null ? `${actual.mejora >= 0 ? 'Subiste' : 'Bajaste'} ${uno(Math.abs(actual.mejora))}` : null}
          />
          {muestraPuesto ? (
            <Dato
              etiqueta="Puesto"
              valor={actual ? `${actual.puesto} de ${actual.evaluados}` : 'Sin datos'}
              detalle={actual ? `Índice ${uno(actual.indice)}` : null}
            />
          ) : (
            <Dato etiqueta="Metas logradas" valor={metas.filter((m) => m.estado === 'LOGRADA').length} detalle="En el año" />
          )}
          <Dato etiqueta="Beneficios" valor={beneficios.length} detalle={`${beneficiosMes.length} este mes`} />
        </dl>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="tarjeta p-6">
          <h2 className="font-bold">Mi promedio por mes</h2>
          <p className="mb-5 mt-0.5 text-xs text-texto-suave">La línea marca 13: por encima sales de la Zona Impulso.</p>
          <ColumnasPromedio meses={evolucion} periodoActual={periodo.id} alElegir={elegirPeriodo} />
        </section>

        <section className="tarjeta p-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-bold">Mis impulsos de {mes.split(' ')[0]}</h2>
            <Link to={`/mis-beneficios?periodo=${periodo.id}`} className="text-sm font-semibold text-acento hover:underline">
              Ver todo
            </Link>
          </div>
          <p className="mt-0.5 text-xs text-texto-suave">Metas cortas que acordaste con tu tutor.</p>
          {metasMes.length === 0 ? (
            <p className="mt-4 text-sm text-texto-suave">
              {actual?.zona === 'IMPULSO' ? 'Tu tutor aún no registra tus impulsos de este mes.' : 'Este mes no tienes impulsos asignados.'}
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {metasMes.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 rounded-xl bg-superficie-2 px-3 py-2.5 text-sm">
                  <span>{m.descripcion}</span>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${ESTILO_META[m.estado]}`}>
                    {ESTADO_META[m.estado]}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <h3 className="mt-6 text-sm font-bold">Beneficios de {mes.split(' ')[0]}</h3>
          {beneficiosMes.length === 0 ? (
            <p className="mt-2 text-sm text-texto-suave">Aún no hay beneficios aprobados este mes.</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {beneficiosMes.map((b) => (
                <li key={b.codigo} className="text-sm">
                  <span className="font-semibold">{b.nombre}</span>
                  <span className="block text-xs text-texto-suave">{b.motivo}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <TarjetaMentoria mentorias={datos.mentorias} />

      <div className="grid gap-6 lg:grid-cols-3">
        {actual && muestraPuesto && (
          <section className="tarjeta p-6">
            <h2 className="font-bold">Cómo se calcula tu índice</h2>
            <div className="mt-4 space-y-3">
              {[
                ['Rendimiento', actual.componentes.R, actual.pesos.R],
                ['Mejora', actual.componentes.M, actual.pesos.M],
                ['Hábitos', actual.componentes.H, actual.pesos.H],
                ['Convivencia', actual.componentes.C, actual.pesos.C],
              ].map(([nombre, valor, peso]) => (
                <div key={nombre}>
                  <div className="flex justify-between text-sm">
                    <span className="text-texto-suave">
                      {nombre} ({pct(peso)})
                    </span>
                    <span className="font-semibold tabular-nums">{uno(valor)}</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-superficie-2">
                    <div className="h-full rounded-full bg-acento" style={{ width: `${valor}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
        {habitos && !muestraPuesto && (
          <section className="tarjeta p-6">
            <h2 className="font-bold">Mis hábitos del mes</h2>
            <div className="mt-4 space-y-3">
              {[
                ['Asistencia', habitos.asistencia],
                ['Puntualidad', habitos.puntualidad],
                ['Tareas entregadas', habitos.tareas],
                ['Hora de lectura', habitos.lectura],
              ].map(([nombre, valor]) => (
                <div key={nombre}>
                  <div className="flex justify-between text-sm">
                    <span className="text-texto-suave">{nombre}</span>
                    <span className="font-semibold tabular-nums">{valor} %</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-superficie-2">
                    <div className="h-full rounded-full bg-acento" style={{ width: `${valor}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
        <section className="tarjeta p-6">
          <h2 className="font-bold">Top 5 de tu aula</h2>
          {top5.length === 0 ? (
            <p className="mt-3 text-sm text-texto-suave">Aún no hay Top 5 este mes.</p>
          ) : (
            <div className="mt-5">
              <Podio etiqueta="Podio de tu aula" estudiantes={top5.map((e, i) => ({ id: i, nombre: `${e.nombres} ${e.apellido}` }))} />
              <FilasPuesto desde={4} estudiantes={top5.slice(3).map((e, i) => ({ id: i, nombre: `${e.nombres} ${e.apellido}` }))} />
            </div>
          )}
        </section>
        <section className="tarjeta p-6">
          <h2 className="font-bold">Los que más mejoraron</h2>
          {topMejora.length === 0 ? (
            <p className="mt-3 text-sm text-texto-suave">Se calcula desde el segundo mes.</p>
          ) : (
            <ol className="mt-3 space-y-1.5 text-sm">
              {topMejora.map((e, i) => (
                <li key={i} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-3">
                    <span className="grid size-6 place-items-center rounded-full bg-superficie-2 text-xs font-bold">{i + 1}</span>
                    {e.nombres} {e.apellido}
                  </span>
                  <span className="font-bold tabular-nums text-acento">+{uno(e.mejora)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
