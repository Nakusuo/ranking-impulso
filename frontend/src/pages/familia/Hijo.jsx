import { Link, useParams, useSearchParams } from 'react-router';
import TarjetaMentoria from '../../components/Mentoria.jsx';
import { CajaError, Cargando, ZONAS, iniciales, nombreMes, uno, useApi } from '../../components/ui.jsx';
import { ColumnasPromedio } from '../../components/Graficos.jsx';
import { ESTADO_META } from '../../components/secciones.js';
import { claseLiteral } from '../../components/calificacion.js';
import { IconoAtras, IconoLibreta } from '../../components/Iconos.jsx';
import { ESTILO_META, SelectorMes } from '../estudiante/comun.jsx';
import { VistaLibreta } from '../estudiante/MiLibreta.jsx';

/** Explicación del mes en palabras simples, sin jerga del sistema. */
function resumenSimple(nombre, actual, tutor) {
  if (!actual) return `${nombre} todavía no tiene la evaluación completa de este mes.`;
  const prom = `Su promedio del mes es ${uno(actual.promedio)} (de 0 a 20)`;
  const mejora =
    actual.mejora == null ? '' : actual.mejora > 0 ? `, ${uno(actual.mejora)} puntos más que el mes pasado` : actual.mejora < 0 ? `, ${uno(-actual.mejora)} puntos menos que el mes pasado` : ', igual que el mes pasado';
  if (actual.zona === 'DESTACADA') return `${prom}${mejora}. Está entre los mejores de su aula: puede ser mentor(a) de un compañero.`;
  if (actual.zona === 'AVANCE') return `${prom}${mejora}. Va bien: con constancia puede llegar a la Zona Destacada.`;
  return `${prom}${mejora}. Está en la Zona Impulso: ${tutor ?? 'su tutor(a)'} lo(a) acompaña con metas cortas para superar el 13. No es un castigo, es un plan de apoyo.`;
}

function Dato({ etiqueta, valor, detalle }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-acento-texto/80">{etiqueta}</dt>
      <dd className="text-xl font-bold tabular-nums">{valor}</dd>
      {detalle && <dd className="text-xs text-acento-texto/80">{detalle}</dd>}
    </div>
  );
}

function Volver() {
  return (
    <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-texto-suave hover:text-texto print:hidden">
      <IconoAtras className="size-4" />
      Mis hijos
    </Link>
  );
}

export function LibretaHijo() {
  const { id } = useParams();
  return <VistaLibreta ruta={`/familia/hijos/${id}/libreta`} titulo="Libreta" antes={<Volver />} paraFamilia />;
}

export default function Hijo() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const periodoParam = params.get('periodo');
  const { datos, error, cargando, recargar } = useApi(`/familia/hijos/${id}/avance${periodoParam ? `?periodo=${periodoParam}` : ''}`);

  if (cargando && !datos) return <Cargando texto="Cargando su avance" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { estudiante, aula, periodo, periodos, actual, evolucion, notasPorCurso, metas, beneficios, consejos, habitos, asistenciaDiaria, muestraPuesto } = datos;
  const nombre = estudiante.nombres.split(' ')[0];
  const mes = nombreMes(periodo);
  const metasMes = metas.filter((m) => m.periodoId === periodo.id);
  const beneficiosMes = beneficios.filter((b) => b.mes === periodo.mes && b.anio === periodo.anio);
  const asistencia = asistenciaDiaria?.asistenciaPct ?? habitos?.asistencia ?? null;
  const elegirPeriodo = (p) => setParams({ periodo: String(p) }, { replace: true });

  return (
    <div className="space-y-6">
      <Volver />

      <section className="tarjeta flex flex-wrap items-end justify-between gap-6 bg-acento-suave p-6 sm:p-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-acento-suave-texto">
            Aula {aula.nombre}, {aula.nivel === 'PRIMARIA' ? 'primaria' : 'secundaria'}. Tutor(a): {aula.tutor ?? 'por asignar'}
          </p>
          <h1 className="mt-1 text-3xl font-bold text-acento-suave-texto">
            {estudiante.nombres} {estudiante.apellidos}
          </h1>
          <p className="mt-2 text-sm text-acento-suave-texto/80">{resumenSimple(nombre, actual, aula.tutor)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <SelectorMes periodos={periodos} periodo={periodo} alElegir={elegirPeriodo} />
          <Link
            to={`/familia/${id}/libreta`}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-acento px-5 text-sm font-semibold text-acento-texto hover:bg-acento-hover"
          >
            <IconoLibreta />
            Ver libreta
          </Link>
        </div>
      </section>

      <section aria-label={`Resumen de ${mes}`} className="tarjeta flex flex-col gap-5 bg-acento p-5 text-acento-texto sm:flex-row sm:items-center sm:gap-8 sm:p-6">
        <div className="flex items-center gap-3">
          <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-acento-suave text-lg font-bold text-acento-suave-texto">
            {iniciales(`${estudiante.nombres} ${estudiante.apellidos}`)}
          </span>
          <div>
            <p className="font-bold leading-tight">{nombre}</p>
            <p className="text-sm text-acento-texto/80">{mes}</p>
          </div>
        </div>
        <dl className="grid flex-1 grid-cols-2 gap-4 lg:grid-cols-4">
          <Dato etiqueta="Zona" valor={actual ? ZONAS[actual.zona].nombre : 'Sin evaluar'} detalle={actual?.superacion ? 'Salió de la Zona Impulso' : null} />
          <Dato etiqueta="Promedio" valor={actual ? uno(actual.promedio) : 'Sin datos'} detalle="De 0 a 20" />
          <Dato
            etiqueta="Asistencia"
            valor={asistencia != null ? `${asistencia} %` : 'Sin datos'}
            detalle={asistenciaDiaria ? `${asistenciaDiaria.faltas} faltas, ${asistenciaDiaria.tardes} tardanzas` : null}
          />
          {muestraPuesto && actual ? (
            <Dato etiqueta="Puesto en su aula" valor={`${actual.puesto} de ${actual.evaluados}`} />
          ) : (
            <Dato etiqueta="Beneficios del mes" valor={beneficiosMes.length} />
          )}
        </dl>
      </section>

      <section>
        <h2 className="mb-1 text-lg font-bold">Cómo ayudar en casa</h2>
        <p className="mb-4 text-sm text-texto-suave">Ideas concretas según sus notas, sus hábitos y sus metas de {mes.split(' ')[0]}.</p>
        <ul className="grid gap-4 md:grid-cols-2">
          {consejos.map((c) => (
            <li key={c.titulo} className="tarjeta p-5">
              <h3 className="font-bold">{c.titulo}</h3>
              <p className="mt-1 text-sm text-texto-suave">{c.texto}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section className="tarjeta overflow-hidden">
          <div className="p-6 pb-3">
            <h2 className="font-bold">Notas de {mes.split(' ')[0]} por curso</h2>
            <p className="mt-0.5 text-xs text-texto-suave">AD 18 a 20, A 14 a 17, B 11 a 13, C 0 a 10.</p>
          </div>
          {notasPorCurso.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-texto-suave">Aún no hay notas este mes.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-texto-suave">
                <tr className="border-b border-borde">
                  <th scope="col" className="px-6 py-2 font-semibold">Curso</th>
                  <th scope="col" className="px-3 py-2 text-right font-semibold">Promedio</th>
                  <th scope="col" className="px-6 py-2 text-center font-semibold">Letra</th>
                </tr>
              </thead>
              <tbody>
                {notasPorCurso.map((c) => (
                  <tr key={c.cursoId} className="border-b border-borde/70 last:border-0">
                    <td className="px-6 py-2.5 font-medium">{c.curso}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{c.promedio != null ? uno(c.promedio) : 'Sin nota'}</td>
                    <td className="px-6 py-2.5 text-center">
                      {c.literal && <span className={`inline-block min-w-9 rounded-full px-2 py-0.5 text-xs font-bold ${claseLiteral(c.literal)}`}>{c.literal}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <div className="space-y-6">
          <TarjetaMentoria mentorias={datos.mentorias} paraFamilia nombre={estudiante.nombres.split(' ')[0]} />
          <section className="tarjeta p-6">
            <h2 className="font-bold">Sus metas del mes</h2>
            {metasMes.length === 0 ? (
              <p className="mt-3 text-sm text-texto-suave">Este mes no tiene metas asignadas.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {metasMes.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-3 rounded-xl bg-superficie-2 px-3 py-2.5 text-sm">
                    <span>{m.descripcion}</span>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${ESTILO_META[m.estado]}`}>{ESTADO_META[m.estado]}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="tarjeta p-6">
            <h2 className="font-bold">Beneficios de {mes.split(' ')[0]}</h2>
            {beneficiosMes.length === 0 ? (
              <p className="mt-3 text-sm text-texto-suave">Aún no hay beneficios aprobados este mes.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {beneficiosMes.map((b) => (
                  <li key={b.codigo} className="text-sm">
                    <span className="font-semibold">{b.nombre}</span>
                    <span className="block text-xs text-texto-suave">{b.descripcion}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <section className="tarjeta p-6">
        <h2 className="font-bold">Su promedio mes a mes</h2>
        <p className="mb-5 mt-0.5 text-xs text-texto-suave">La línea marca 13: por encima sale de la Zona Impulso. Toca un mes para verlo.</p>
        <ColumnasPromedio meses={evolucion} periodoActual={periodo.id} alElegir={elegirPeriodo} />
      </section>
    </div>
  );
}
