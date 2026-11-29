import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CajaError, Cabecera, Cargando, Filtros, cursoCorto, nombreMes, nombreMesTitulo, nombreNivel, uno, useApi } from '../../components/ui.jsx';
import { BarraZonas, ColumnasImpulso, DonaZonas } from '../../components/Graficos.jsx';
import { useAuth } from '../../auth.jsx';

const pct = (parte, total) => (total ? Math.round((parte / total) * 100) : 0);
const conSigno = (valor) => {
  const n = Math.round(valor * 10) / 10; // -0,04 se muestra como 0,0 (sin signo)
  return n > 0 ? `+${uno(n)}` : n < 0 ? `-${uno(-n)}` : '0,0';
};

/** Promedio escrito con una barra de 0 a 20 al lado. En rojo tierra si es de 13 o menos. */
function Promedio({ valor }) {
  if (valor == null) return <span className="text-texto-suave">Sin datos</span>;
  return (
    <span className="flex items-center justify-end gap-2.5">
      <span className={`w-9 text-right font-semibold tabular-nums ${valor <= 13 ? 'text-peligro' : ''}`}>{uno(valor)}</span>
      <span className="hidden h-2 w-20 rounded-full bg-superficie-2 sm:block" aria-hidden>
        <span className="block h-full rounded-full bg-acento" style={{ width: `${(valor / 20) * 100}%` }} />
      </span>
    </span>
  );
}

/** Zonas con barra y números: D, A, I (con el nombre completo para lectores de pantalla). */
function Zonas({ zonas }) {
  return (
    <div className="min-w-36">
      <BarraZonas zonas={zonas} />
      <p className="mt-1 flex justify-between gap-2 text-xs tabular-nums text-texto-suave" aria-hidden>
        <span>Dest. {zonas.DESTACADA}</span>
        <span>Av. {zonas.AVANCE}</span>
        <span className="font-semibold text-texto">Imp. {zonas.IMPULSO}</span>
      </p>
    </div>
  );
}

/** Encabezado de columna que ordena la tabla. */
function Columna({ clave, orden, alOrdenar, children, alinear = 'right' }) {
  const activa = orden.clave === clave;
  return (
    <th
      scope="col"
      aria-sort={activa ? (orden.dir === 1 ? 'ascending' : 'descending') : 'none'}
      className={`px-3 py-2 font-semibold ${alinear === 'right' ? 'text-right' : 'text-left'}`}
    >
      <button
        type="button"
        onClick={() => alOrdenar(clave)}
        className={`inline-flex min-h-10 items-center gap-1 rounded-lg px-1 hover:text-texto ${activa ? 'text-texto' : ''}`}
      >
        {children}
        <span aria-hidden className="w-3 text-[10px]">
          {activa ? (orden.dir === 1 ? '▲' : '▼') : ''}
        </span>
      </button>
    </th>
  );
}

function useOrden(inicial) {
  const [orden, setOrden] = useState(inicial);
  const alOrdenar = (clave) => setOrden((o) => (o.clave === clave ? { clave, dir: -o.dir } : { clave, dir: clave === 'nombre' ? 1 : -1 }));
  const ordenar = (filas, valor) =>
    [...filas].sort((a, b) => {
      const va = valor(a, orden.clave);
      const vb = valor(b, orden.clave);
      if (va == null) return 1;
      if (vb == null) return -1;
      return (typeof va === 'string' ? va.localeCompare(vb, 'es', { numeric: true }) : va - vb) * orden.dir;
    });
  return { orden, alOrdenar, ordenar };
}

const valorFila = (f, clave) =>
  ({
    nombre: f.orden ?? f.nombre,
    promedio: f.promedio,
    impulso: f.evaluados ? f.zonas.IMPULSO / f.evaluados : null,
    asistencia: f.asistenciaPct,
    mejora: f.mejora,
    evaluados: f.evaluados,
  })[clave];

function TablaAulas({ aulas, periodo, verNivel }) {
  const { orden, alOrdenar, ordenar } = useOrden({ clave: 'nombre', dir: 1 });
  const filas = ordenar(
    aulas.map((a) => ({ ...a, orden: `${a.nivel} ${a.grado} ${a.seccion}` })),
    valorFila,
  );
  return (
    <table className="w-full min-w-max text-sm">
      <thead className="text-xs text-texto-suave">
        <tr className="border-b border-borde">
          <Columna clave="nombre" orden={orden} alOrdenar={alOrdenar} alinear="left">
            Aula
          </Columna>
          <Columna clave="evaluados" orden={orden} alOrdenar={alOrdenar}>
            Evaluados
          </Columna>
          <Columna clave="promedio" orden={orden} alOrdenar={alOrdenar}>
            Promedio
          </Columna>
          <Columna clave="mejora" orden={orden} alOrdenar={alOrdenar}>
            Cambio
          </Columna>
          <Columna clave="impulso" orden={orden} alOrdenar={alOrdenar} alinear="left">
            Zonas
          </Columna>
          <Columna clave="asistencia" orden={orden} alOrdenar={alOrdenar}>
            Asistencia
          </Columna>
        </tr>
      </thead>
      <tbody>
        {filas.map((a) => (
          <tr key={a.id} className="border-b border-borde/70 hover:bg-superficie-2/60">
            <th scope="row" className="py-2.5 pl-4 pr-3 text-left font-normal">
              <Link to={`/aulas/${a.id}/ranking?periodo=${periodo.id}`} className="font-semibold hover:text-acento hover:underline">
                {a.nombre}
                {verNivel && <span className="font-normal text-texto-suave"> {nombreNivel(a.nivel).toLowerCase()}</span>}
              </Link>
              <span className="block text-xs text-texto-suave">{a.tutor ? `Tutoría: ${a.tutor}` : 'Sin tutor'}</span>
            </th>
            <td className="px-3 text-right tabular-nums">
              {a.evaluados} <span className="text-texto-suave">de {a.estudiantes}</span>
            </td>
            <td className="px-3">
              <Promedio valor={a.promedio} />
            </td>
            <td className="px-3 text-right tabular-nums">{a.mejora != null ? conSigno(a.mejora) : <span className="text-texto-suave">Sin datos</span>}</td>
            <td className="px-3">
              <Zonas zonas={a.zonas} />
            </td>
            <td className="px-3 pr-4 text-right tabular-nums">{a.asistenciaPct != null ? `${a.asistenciaPct} %` : <span className="text-texto-suave">Sin datos</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function TablaGrados({ grados, verNivel }) {
  const { orden, alOrdenar, ordenar } = useOrden({ clave: 'nombre', dir: 1 });
  const filas = ordenar(
    grados.map((g) => ({ ...g, orden: `${g.nivel} ${g.grado}` })),
    valorFila,
  );
  return (
    <table className="w-full min-w-max text-sm">
      <thead className="text-xs text-texto-suave">
        <tr className="border-b border-borde">
          <Columna clave="nombre" orden={orden} alOrdenar={alOrdenar} alinear="left">
            Grado
          </Columna>
          <Columna clave="evaluados" orden={orden} alOrdenar={alOrdenar}>
            Evaluados
          </Columna>
          <Columna clave="promedio" orden={orden} alOrdenar={alOrdenar}>
            Promedio
          </Columna>
          <Columna clave="impulso" orden={orden} alOrdenar={alOrdenar} alinear="left">
            Zonas
          </Columna>
          <Columna clave="asistencia" orden={orden} alOrdenar={alOrdenar}>
            Asistencia
          </Columna>
        </tr>
      </thead>
      <tbody>
        {filas.map((g) => (
          <tr key={`${g.nivel}-${g.grado}`} className="border-b border-borde/70">
            <th scope="row" className="py-2.5 pl-4 pr-3 text-left font-normal">
              <span className="font-semibold">
                {g.grado}.° {verNivel ? nombreNivel(g.nivel).toLowerCase() : 'grado'}
              </span>
              <span className="block text-xs text-texto-suave">
                {g.secciones.length === 1 ? `Sección ${g.secciones[0]}` : `Secciones ${g.secciones.join(' y ')}`}
              </span>
            </th>
            <td className="px-3 text-right tabular-nums">
              {g.evaluados} <span className="text-texto-suave">de {g.estudiantes}</span>
            </td>
            <td className="px-3">
              <Promedio valor={g.promedio} />
            </td>
            <td className="px-3">
              <Zonas zonas={g.zonas} />
            </td>
            <td className="px-3 pr-4 text-right tabular-nums">{g.asistenciaPct != null ? `${g.asistenciaPct} %` : <span className="text-texto-suave">Sin datos</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function TablaCursos({ cursos, verNivel }) {
  const { orden, alOrdenar, ordenar } = useOrden({ clave: 'promedio', dir: 1 });
  const filas = ordenar(cursos, (c, clave) =>
    ({ nombre: c.nombre, promedio: c.promedio, enInicio: c.evaluados ? c.enInicio / c.evaluados : null, evaluados: c.evaluados })[clave],
  );
  return (
    <table className="w-full min-w-max text-sm">
      <thead className="text-xs text-texto-suave">
        <tr className="border-b border-borde">
          <Columna clave="nombre" orden={orden} alOrdenar={alOrdenar} alinear="left">
            Curso
          </Columna>
          <Columna clave="promedio" orden={orden} alOrdenar={alOrdenar}>
            Promedio
          </Columna>
          <Columna clave="enInicio" orden={orden} alOrdenar={alOrdenar}>
            En inicio (C)
          </Columna>
          <th scope="col" className="px-3 py-2 text-left font-semibold">
            Aula más baja
          </th>
          <th scope="col" className="px-3 py-2 pr-4 text-left font-semibold">
            Aula más alta
          </th>
        </tr>
      </thead>
      <tbody>
        {filas.map((c) => {
          const aulas = [...c.aulas].sort((a, b) => a.promedio - b.promedio);
          const baja = aulas[0];
          const alta = aulas.at(-1);
          return (
            <tr key={c.id} className="border-b border-borde/70">
              <th scope="row" className="py-2.5 pl-4 pr-3 text-left font-normal">
                <span className="font-semibold" title={c.nombre}>
                  {cursoCorto(c.nombre)}
                </span>
                {c.priorizado && <span className="text-acento"> x2</span>}
                {verNivel && <span className="block text-xs text-texto-suave">{nombreNivel(c.nivel)}</span>}
              </th>
              <td className="px-3">
                <Promedio valor={c.promedio} />
              </td>
              <td className="px-3 text-right tabular-nums">
                {c.enInicio} <span className="text-texto-suave">({pct(c.enInicio, c.evaluados)} %)</span>
              </td>
              <td className="px-3 tabular-nums">
                {baja && aulas.length > 1 ? (
                  <>
                    {baja.aula} <span className="text-texto-suave">{uno(baja.promedio)}</span>
                  </>
                ) : (
                  <span className="text-texto-suave">Un aula</span>
                )}
              </td>
              <td className="px-3 pr-4 tabular-nums">
                {alta && aulas.length > 1 ? (
                  <>
                    {alta.aula} <span className="text-texto-suave">{uno(alta.promedio)}</span>
                  </>
                ) : (
                  <span className="text-texto-suave">Un aula</span>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const VISTAS = [
  { valor: 'aulas', texto: 'Por aula' },
  { valor: 'grados', texto: 'Por grado' },
  { valor: 'cursos', texto: 'Por curso' },
];

export default function Panel() {
  const { usuario } = useAuth();
  const [params, setParams] = useSearchParams();
  const [vista, setVista] = useState('aulas');
  const periodoElegido = params.get('periodo');
  const nivelElegido = params.get('nivel');
  const consulta = new URLSearchParams();
  if (periodoElegido) consulta.set('periodo', periodoElegido);
  if (nivelElegido) consulta.set('nivel', nivelElegido);
  const { datos, error, cargando, recargar } = useApi(`/direccion/panel${consulta.size ? `?${consulta}` : ''}`);

  const cambiar = (clave, valor) => {
    const p = new URLSearchParams(params);
    if (valor) p.set(clave, valor);
    else p.delete(clave);
    setParams(p, { replace: true });
  };

  if (cargando && !datos) return <Cargando texto="Cargando panel" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;
  if (!datos.periodo) return <p className="text-texto-suave">Todavía no hay un año escolar con meses en curso.</p>;

  const { resumen, periodo, periodos, evolucion, aulas, grados, cursos, nivel, nivelFijo } = datos;
  const mes = nombreMes(periodo);
  const iActual = evolucion.findIndex((m) => m.id === periodo.id);
  const anterior = iActual > 0 ? evolucion[iActual - 1] : null;
  const cambioPromedio = anterior?.promedio != null && resumen.promedio != null ? resumen.promedio - anterior.promedio : null;
  const verNivel = !nivel;
  const titulo = nivelFijo ? `Panel de ${nombreNivel(usuario.nivel).toLowerCase()}` : 'Panel del colegio';

  return (
    <div className="space-y-6">
      <Cabecera
        titulo={titulo}
        descripcion={`Cómo va ${nivel ? `${nombreNivel(nivel).toLowerCase()}` : 'el colegio'} en ${mes}. Solo cuentan los estudiantes con notas y hábitos del mes registrados.`}
      >
        <label className="flex items-center gap-3 text-sm">
          <span className="font-semibold text-texto-suave">Mes</span>
          <select
            value={periodo.id}
            onChange={(e) => cambiar('periodo', e.target.value === String(periodos[0]?.id) ? null : e.target.value)}
            className="min-h-11 rounded-full border-0 bg-superficie pl-4 pr-10 text-base font-semibold shadow-tarjeta"
          >
            {periodos.map((p) => (
              <option key={p.id} value={p.id}>
                {nombreMesTitulo(p)}
              </option>
            ))}
          </select>
        </label>
      </Cabecera>

      {!nivelFijo && (
        <Filtros
          etiqueta="Nivel"
          valor={nivel ?? ''}
          alCambiar={(v) => cambiar('nivel', v || null)}
          opciones={[
            { valor: '', texto: 'Todo el colegio' },
            { valor: 'PRIMARIA', texto: 'Primaria' },
            { valor: 'SECUNDARIA', texto: 'Secundaria' },
          ]}
        />
      )}

      <section aria-label={`Resumen de ${mes}`} className="tarjeta grid grid-cols-2 gap-x-6 gap-y-5 p-5 sm:p-6 lg:grid-cols-4">
        <div>
          <p className="text-sm text-texto-suave">Evaluados</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {resumen.evaluados} <span className="text-base font-semibold text-texto-suave">de {resumen.estudiantes}</span>
          </p>
          <p className="text-xs text-texto-suave">
            {resumen.aulas} {resumen.aulas === 1 ? 'aula' : 'aulas'}
          </p>
        </div>
        <div>
          <p className="text-sm text-texto-suave">Promedio general</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{resumen.promedio != null ? uno(resumen.promedio) : 'Sin datos'}</p>
          <p className="text-xs text-texto-suave">
            {cambioPromedio != null ? `${conSigno(cambioPromedio)} respecto al mes anterior` : 'Escala de 0 a 20'}
          </p>
        </div>
        <div>
          <p className="text-sm text-texto-suave">En Zona Impulso</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {resumen.zonas.IMPULSO} <span className="text-base font-semibold text-texto-suave">{pct(resumen.zonas.IMPULSO, resumen.evaluados)} %</span>
          </p>
          <p className="text-xs text-texto-suave">Promedio de 13 o menos, con plan de apoyo</p>
        </div>
        <div>
          <p className="text-sm text-texto-suave">Asistencia</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{resumen.asistenciaPct != null ? `${resumen.asistenciaPct} %` : 'Sin datos'}</p>
          <p className="text-xs text-texto-suave">Promedio de los evaluados</p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="tarjeta p-5 sm:p-6 lg:col-span-3">
          <h2 className="font-bold">Zona Impulso mes a mes</h2>
          <p className="mb-5 mt-1 text-sm text-texto-suave">Parte de los evaluados con promedio de 13 o menos. Toca un mes para abrirlo.</p>
          <ColumnasImpulso
            meses={evolucion}
            periodoActual={periodo.id}
            alElegir={(id) => cambiar('periodo', String(id))}
            etiquetaPromedio="promedio general"
          />
        </section>
        <section className="tarjeta p-5 sm:p-6 lg:col-span-2">
          <h2 className="font-bold">Zonas en {mes.split(' ')[0]}</h2>
          <p className="mb-5 mt-1 text-sm text-texto-suave">La Zona Destacada es el Top 5 de cada aula.</p>
          <DonaZonas resumen={resumen.zonas} />
        </section>
      </div>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Comparar</h2>
            <p className="text-sm text-texto-suave">Toca el título de una columna para ordenar. En rojo, promedios de 13 o menos.</p>
          </div>
          <Filtros etiqueta="Comparar por" valor={vista} alCambiar={setVista} opciones={VISTAS} />
        </div>
        <div className="tarjeta overflow-x-auto [&_tr>*:first-child]:sticky [&_tr>*:first-child]:left-0 [&_tr>*:first-child]:z-10 [&_tr>*:first-child]:bg-superficie">
          {vista === 'aulas' && <TablaAulas aulas={aulas} periodo={periodo} verNivel={verNivel} />}
          {vista === 'grados' && <TablaGrados grados={grados} verNivel={verNivel} />}
          {vista === 'cursos' &&
            (cursos.length ? (
              <TablaCursos cursos={cursos} verNivel={verNivel} />
            ) : (
              <p className="p-5 text-sm text-texto-suave">Aún no hay notas en {mes}.</p>
            ))}
        </div>
      </section>
    </div>
  );
}
