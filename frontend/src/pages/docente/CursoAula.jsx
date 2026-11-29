import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { CajaError, Cargando, Filtros, fechaCorta, nombreMes, nombreMesTitulo, nombreNivel, uno, useApi } from '../../components/ui.jsx';
import { ColumnasCurso } from '../../components/Graficos.jsx';
import { ESCALA_LITERAL, claseLiteral } from '../../components/calificacion.js';

export const REFUERZO = {
  ALTO: { texto: 'Refuerzo urgente', clase: 'bg-peligro-suave text-peligro' },
  MEDIO: { texto: 'Refuerzo', clase: 'bg-rosa text-texto' },
};

export function EtiquetaRefuerzo({ refuerzo }) {
  if (!refuerzo?.nivel) return null;
  const r = REFUERZO[refuerzo.nivel];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${r.clase}`}>{r.texto}</span>;
}

const cambio = (actual, anterior) => {
  if (actual == null || anterior == null) return null;
  const d = Math.round((actual - anterior) * 10) / 10;
  return d;
};

export default function CursoAula() {
  const { aulaId, cursoId } = useParams();
  const [params, setParams] = useSearchParams();
  const [filtro, setFiltro] = useState('todos');
  const periodoElegido = params.get('periodo');
  const { datos, error, cargando, recargar } = useApi(
    `/mis-cursos/${aulaId}/${cursoId}/aula${periodoElegido ? `?periodo=${periodoElegido}` : ''}`,
  );

  if (cargando && !datos) return <Cargando texto="Cargando el aula" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { info, periodo, periodoAnterior, periodos, evaluaciones, evolucion, distribucion, estudiantes } = datos;
  const mes = nombreMes(periodo).split(' ')[0];
  const conRefuerzo = estudiantes.filter((e) => e.refuerzo.nivel);
  const urgentes = conRefuerzo.filter((e) => e.refuerzo.nivel === 'ALTO').length;
  const lista = filtro === 'refuerzo' ? [...conRefuerzo].sort((a, b) => a.promedio - b.promedio) : estudiantes;
  const evaluadosMes = Object.values(distribucion).reduce((s, n) => s + n, 0);
  const sufijo = periodoElegido ? `?periodo=${periodoElegido}` : '';

  return (
    <div className="space-y-6">
      <div>
        <Link
          to={info.esDocente ? '/cursos' : `/aulas/${info.aulaId}/notas`}
          className="text-sm font-semibold text-texto-suave hover:text-texto"
        >
          {info.esDocente ? 'Volver a mis cursos' : 'Volver a las notas del aula'}
        </Link>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-acento">
              Aula {info.aula}, {nombreNivel(info.nivel).toLowerCase()}
            </p>
            <h1 className="text-3xl font-bold">{info.curso}</h1>
            <p className="text-sm text-texto-suave">Profesor(a): {info.docente ?? 'sin asignar'}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-3 text-sm">
              <span className="font-semibold text-texto-suave">Mes</span>
              <select
                value={periodo.id}
                onChange={(e) => setParams(e.target.value === String(periodos[0].id) ? {} : { periodo: e.target.value }, { replace: true })}
                className="min-h-11 rounded-full border-0 bg-superficie pl-4 pr-10 text-base font-semibold shadow-tarjeta"
              >
                {periodos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {nombreMesTitulo(p)}
                  </option>
                ))}
              </select>
            </label>
            <Link
              to={`/cursos/${info.aulaId}/${info.cursoId}?mes=${periodo.mes}`}
              className="inline-flex min-h-11 items-center rounded-full bg-acento px-5 text-sm font-semibold text-acento-texto hover:bg-acento-hover"
            >
              {info.esDocente && info.anioEstado !== 'CERRADO' ? 'Registrar notas' : 'Ver registro de notas'}
            </Link>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="tarjeta p-5 sm:p-6 lg:col-span-3">
          <h2 className="font-bold">Promedio del aula en el curso</h2>
          <p className="mb-5 mt-1 text-sm text-texto-suave">Mes a mes, con la línea de 13 (bajo ella está la Zona Impulso).</p>
          <ColumnasCurso meses={evolucion.map((m) => ({ ...m, promedioAula: null }))} />
        </section>
        <section className="tarjeta p-5 sm:p-6 lg:col-span-2">
          <h2 className="font-bold">Libreta de {mes}</h2>
          <p className="mb-4 mt-1 text-sm text-texto-suave">
            {evaluadosMes} {evaluadosMes === 1 ? 'estudiante' : 'estudiantes'} con nota, según su promedio del mes redondeado.
          </p>
          <ul className="space-y-3">
            {ESCALA_LITERAL.map((e) => (
              <li key={e.letra} className="flex items-center gap-3 text-sm">
                <span className={`grid w-9 shrink-0 place-items-center rounded-lg py-0.5 text-xs font-bold ${claseLiteral(e.letra)}`}>{e.letra}</span>
                <span className="w-32 shrink-0 text-texto-suave">{e.nombre}</span>
                <span className="h-2 flex-1 rounded-full bg-superficie-2" aria-hidden>
                  <span
                    className="block h-full rounded-full bg-acento"
                    style={{ width: `${evaluadosMes ? (distribucion[e.letra] / evaluadosMes) * 100 : 0}%` }}
                  />
                </span>
                <span className="w-6 text-right font-semibold tabular-nums">{distribucion[e.letra]}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="max-w-2xl">
            <h2 className="text-lg font-bold">Estudiantes</h2>
            <p className="text-sm text-texto-suave">
              {conRefuerzo.length === 0
                ? `Nadie necesita reforzamiento en ${mes}.`
                : `${conRefuerzo.length} ${conRefuerzo.length === 1 ? 'necesita' : 'necesitan'} reforzamiento en ${mes}${urgentes ? `, ${urgentes} con promedio en inicio (C)` : ''}: promedio de 13 o menos, o bajaron 2 puntos o más${periodoAnterior ? ` desde ${nombreMes(periodoAnterior).split(' ')[0]}` : ''}.`}{' '}
              Toca un nombre para ver su ficha.
            </p>
          </div>
          <Filtros
            etiqueta="Qué estudiantes mostrar"
            valor={filtro}
            alCambiar={setFiltro}
            opciones={[
              { valor: 'todos', texto: `Todos (${estudiantes.length})` },
              { valor: 'refuerzo', texto: `Necesitan refuerzo (${conRefuerzo.length})` },
            ]}
          />
        </div>

        <div className="tarjeta overflow-x-auto">
          <table className="w-full min-w-max text-sm">
            <thead className="text-xs text-texto-suave">
              <tr className="border-b border-borde">
                <th scope="col" className="sticky left-0 z-10 bg-superficie py-3 pl-4 pr-3 text-left font-semibold">
                  Estudiante
                </th>
                {evaluaciones.map((ev) => (
                  <th key={ev.id} scope="col" className="px-2 py-3 text-right font-semibold" title={`${ev.tipo}: ${ev.tema}`}>
                    {fechaCorta(ev.fecha)}
                  </th>
                ))}
                <th scope="col" className="px-3 py-3 text-right font-semibold">
                  Promedio
                </th>
                <th scope="col" className="px-3 py-3 text-right font-semibold">
                  Cambio
                </th>
                <th scope="col" className="px-3 py-3 text-right font-semibold">
                  Asistencia
                </th>
                <th scope="col" className="px-3 py-3 pr-4 text-left font-semibold">
                  Seguimiento
                </th>
              </tr>
            </thead>
            <tbody>
              {lista.map((e) => {
                const d = cambio(e.promedio, e.promedioAnterior);
                return (
                  <tr key={e.id} className="border-b border-borde/70 hover:bg-superficie-2/60">
                    <th scope="row" className="sticky left-0 bg-superficie py-2 pl-4 pr-3 text-left font-normal">
                      <Link
                        to={`/cursos/${info.aulaId}/${info.cursoId}/estudiantes/${e.id}${sufijo}`}
                        className="inline-flex min-h-10 items-center font-semibold hover:text-acento hover:underline"
                      >
                        {e.apellidos}, {e.nombres}
                      </Link>
                    </th>
                    {e.notas.map((n, i) => (
                      <td key={evaluaciones[i].id} className={`px-2 text-right tabular-nums ${n == null ? 'text-texto-suave' : n <= 10 ? 'font-bold text-peligro' : ''}`}>
                        {n ?? 'Falta'}
                      </td>
                    ))}
                    <td className="px-3 text-right">
                      {e.promedio != null ? (
                        <span className="inline-flex items-center gap-2">
                          <span className="font-semibold tabular-nums">{uno(e.promedio)}</span>
                          <span className={`grid w-8 place-items-center rounded-md py-0.5 text-xs font-bold ${claseLiteral(e.literal)}`}>{e.literal}</span>
                        </span>
                      ) : (
                        <span className="text-texto-suave">Sin notas</span>
                      )}
                    </td>
                    <td className={`px-3 text-right tabular-nums ${d != null && d <= -2 ? 'font-bold text-peligro' : ''}`}>
                      {d == null ? <span className="text-texto-suave">Sin datos</span> : d > 0 ? `+${uno(d)}` : d < 0 ? `-${uno(-d)}` : '0,0'}
                    </td>
                    <td className="px-3 text-right tabular-nums">
                      {e.asistenciaPct != null ? `${e.asistenciaPct} %` : <span className="text-texto-suave">Sin datos</span>}
                    </td>
                    <td className="px-3 pr-4">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <EtiquetaRefuerzo refuerzo={e.refuerzo} />
                        {e.observaciones > 0 && (
                          <span className="text-xs text-texto-suave">
                            {e.observaciones} {e.observaciones === 1 ? 'observación' : 'observaciones'}
                          </span>
                        )}
                        {!e.refuerzo.nivel && !e.observaciones && <span className="text-xs text-texto-suave">Sin alertas</span>}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
