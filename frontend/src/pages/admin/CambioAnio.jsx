import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api.js';
import {
  Boton,
  Cabecera,
  CajaError,
  Campo,
  Cargando,
  Casilla,
  Confirmar,
  ErrorFormulario,
  MESES,
  Selector,
  nombreNivel,
  useApi,
  useAviso,
} from '../../components/ui.jsx';

const RESULTADOS = {
  PROMOVIDO: 'Pasa de grado',
  REPITE: 'Repite el grado',
  EGRESADO: 'Egresa',
  RETIRADO: 'Se retira',
};
const sigue = (r) => r === 'PROMOVIDO' || r === 'REPITE';
const mesTitulo = (m) => MESES[m - 1].charAt(0).toUpperCase() + MESES[m - 1].slice(1);

function Paso({ numero, titulo, hecho, children }) {
  return (
    <section className="tarjeta p-6">
      <div className="flex items-center gap-3">
        <span
          className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold ${hecho ? 'bg-acento text-acento-texto' : 'bg-superficie-2 text-texto'}`}
          aria-hidden
        >
          {numero}
        </span>
        <h2 className="text-lg font-bold">
          {titulo}
          {hecho && <span className="sr-only"> (completo)</span>}
        </h2>
      </div>
      <div className="mt-4 sm:pl-11">{children}</div>
    </section>
  );
}

/** Paso 1: crear el año nuevo, copiando las aulas y profesores del actual. */
function CrearAnio({ actual, alCrear }) {
  const [v, setV] = useState({ mesInicio: actual.mesInicio, mesFin: actual.mesFin, tipoTramo: actual.tipoTramo, copiar: true });
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const avisar = useAviso();
  const anio = actual.anio + 1;

  const crear = async () => {
    setGuardando(true);
    setError(null);
    try {
      const r = await api('/admin/anios', {
        method: 'POST',
        body: { anio, mesInicio: v.mesInicio, mesFin: v.mesFin, tipoTramo: v.tipoTramo, copiarDeAnioId: v.copiar ? actual.id : null },
      });
      avisar(`Año ${anio} creado${r.aulasCopiadas ? ` con ${r.aulasCopiadas} aulas` : ''}`);
      alCrear();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const opciones = (desde, hasta) =>
    Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i).map((m) => (
      <option key={m} value={m}>
        {mesTitulo(m)}
      </option>
    ));

  return (
    <div className="space-y-4">
      <p className="text-sm text-texto-suave">
        El año {anio} se prepara mientras {actual.anio} sigue en curso. Nadie lo verá hasta que lo actives en el último paso.
      </p>
      <ErrorFormulario mensaje={error} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Selector id="inicio" etiqueta="Empieza en" value={v.mesInicio} onChange={(e) => setV((p) => ({ ...p, mesInicio: Number(e.target.value) }))}>
          {opciones(1, v.mesFin)}
        </Selector>
        <Selector id="fin" etiqueta="Termina en" value={v.mesFin} onChange={(e) => setV((p) => ({ ...p, mesFin: Number(e.target.value) }))}>
          {opciones(v.mesInicio, 12)}
        </Selector>
        <Selector id="tramo" etiqueta="Se divide en" value={v.tipoTramo} onChange={(e) => setV((p) => ({ ...p, tipoTramo: e.target.value }))}>
          <option value="BIMESTRE">4 bimestres</option>
          <option value="TRIMESTRE">3 trimestres</option>
        </Selector>
      </div>
      <Casilla
        id="copiar"
        etiqueta={`Copiar las aulas, tutores y profesores de ${actual.anio}`}
        ayuda="Después puedes cambiar lo que haga falta."
        checked={v.copiar}
        onChange={(e) => setV((p) => ({ ...p, copiar: e.target.checked }))}
      />
      <Boton variante="primario" cargando={guardando} onClick={crear}>
        Crear año {anio}
      </Boton>
    </div>
  );
}

/** Paso 3: resultado de cada estudiante y su aula del año nuevo. */
function Promocion({ nuevo, alGuardar }) {
  const { datos, error, cargando, recargar } = useApi(`/admin/anios/${nuevo.id}/promocion`);
  const [cambios, setCambios] = useState({});
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const avisar = useAviso();

  const estudiantes = useMemo(
    () => (datos?.estudiantes ?? []).map((e) => ({ ...e, ...cambios[e.id] })),
    [datos, cambios],
  );

  if (cargando) return <Cargando texto="Cargando estudiantes" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { aulasNuevas } = datos;
  const porAula = new Map();
  for (const e of estudiantes) {
    const clave = `${e.aulaActual.nivel}-${e.aulaActual.id}`;
    if (!porAula.has(clave)) porAula.set(clave, { aula: e.aulaActual, estudiantes: [] });
    porAula.get(clave).estudiantes.push(e);
  }
  const sinAula = estudiantes.filter((e) => sigue(e.resultado) && !e.aulaDestinoId).length;
  const guardados = datos.estudiantes.filter((e) => e.guardado).length;
  const cuenta = (r) => estudiantes.filter((e) => e.resultado === r).length;

  const cambiar = (e, campo, valor) =>
    setCambios((p) => {
      const actual = { resultado: e.resultado, aulaDestinoId: e.aulaDestinoId, ...p[e.id] };
      actual[campo] = valor;
      if (campo === 'resultado' && !sigue(valor)) actual.aulaDestinoId = null;
      if (campo === 'resultado' && sigue(valor) && !actual.aulaDestinoId) {
        // Sugiere el aula del grado que corresponde, con la misma sección si existe
        const a = e.aulaActual;
        const destino =
          valor === 'REPITE'
            ? { nivel: a.nivel, grado: a.grado }
            : a.nivel === 'PRIMARIA' && a.grado === 6
              ? { nivel: 'SECUNDARIA', grado: 1 }
              : { nivel: a.nivel, grado: a.grado + 1 };
        const candidatas = aulasNuevas.filter((x) => x.nivel === destino.nivel && x.grado === destino.grado);
        actual.aulaDestinoId = (candidatas.find((x) => x.nombre.endsWith(a.nombre.split(' ').at(-1))) ?? candidatas[0])?.id ?? null;
      }
      return { ...p, [e.id]: actual };
    });

  const guardar = async () => {
    setGuardando(true);
    setErrores({});
    setErrorGeneral(null);
    try {
      await api(`/admin/anios/${nuevo.id}/promocion`, {
        method: 'PUT',
        body: { decisiones: estudiantes.map((e) => ({ estudianteId: e.id, resultado: e.resultado, aulaDestinoId: e.aulaDestinoId })) },
      });
      avisar(`Resultados de ${estudiantes.length} estudiantes guardados`);
      setCambios({});
      recargar();
      alGuardar();
    } catch (err) {
      setErrorGeneral(err.message);
      if (Array.isArray(err.detalles)) setErrores(Object.fromEntries(err.detalles.map((d) => [d.estudianteId, d.mensaje])));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-texto-suave">
        Por defecto todos pasan al grado siguiente (6.° de primaria a 1.° de secundaria) y 5.° de secundaria egresa. Cambia solo
        a quienes repiten o se retiran. Puedes guardar y volver después.
      </p>
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        {Object.entries(RESULTADOS).map(([r, t]) => (
          <div key={r} className="rounded-xl bg-superficie-2 px-4 py-3">
            <dt className="text-xs text-texto-suave">{t}</dt>
            <dd className="text-lg font-bold tabular-nums">{cuenta(r)}</dd>
          </div>
        ))}
      </dl>
      {sinAula > 0 && (
        <p className="rounded-xl bg-peligro-suave px-4 py-3 text-sm text-peligro">
          {sinAula} {sinAula === 1 ? 'estudiante no tiene' : 'estudiantes no tienen'} aula en {nuevo.anio}: crea el aula que falta en el paso 2 o elige otra.
        </p>
      )}
      <ErrorFormulario mensaje={errorGeneral} />

      <div className="space-y-2">
        {[...porAula.values()].map(({ aula, estudiantes: lista }) => {
          const conCambios = lista.filter((e) => e.resultado !== 'PROMOVIDO' && e.resultado !== 'EGRESADO').length;
          const conError = lista.some((e) => errores[e.id] || (sigue(e.resultado) && !e.aulaDestinoId));
          return (
            <details key={`${aula.nivel}-${aula.id}`} className="rounded-2xl border border-borde" open={conError}>
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3">
                <span className="font-semibold">
                  {aula.nombre} {nombreNivel(aula.nivel).toLowerCase()}
                </span>
                <span className="text-sm text-texto-suave">
                  {lista.length} estudiantes{conCambios > 0 && `, ${conCambios} con otro resultado`}
                  {conError && <span className="font-semibold text-peligro">, por revisar</span>}
                </span>
              </summary>
              <ul className="divide-y divide-borde/70 border-t border-borde">
                {lista.map((e) => (
                  <li key={e.id} className={`grid gap-2 px-4 py-3 sm:grid-cols-[1fr_11rem_11rem] sm:items-center ${errores[e.id] ? 'bg-peligro-suave' : ''}`}>
                    <span className="text-sm">
                      <span className="font-medium">
                        {e.apellidos}, {e.nombres}
                      </span>
                      {errores[e.id] && <span className="block text-xs text-peligro">{errores[e.id]}</span>}
                    </span>
                    <select
                      aria-label={`Resultado de ${e.nombres} ${e.apellidos}`}
                      value={e.resultado}
                      onChange={(ev) => cambiar(e, 'resultado', ev.target.value)}
                      className="min-h-10 rounded-lg border border-borde bg-superficie px-2 text-sm"
                    >
                      {Object.entries(RESULTADOS).map(([r, t]) => (
                        <option key={r} value={r}>
                          {t}
                        </option>
                      ))}
                    </select>
                    {sigue(e.resultado) ? (
                      <select
                        aria-label={`Aula de ${e.nombres} ${e.apellidos} en ${nuevo.anio}`}
                        value={e.aulaDestinoId ?? ''}
                        onChange={(ev) => cambiar(e, 'aulaDestinoId', ev.target.value ? Number(ev.target.value) : null)}
                        className={`min-h-10 rounded-lg border bg-superficie px-2 text-sm ${e.aulaDestinoId ? 'border-borde' : 'border-peligro'}`}
                      >
                        <option value="">Elegir aula</option>
                        {aulasNuevas.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.nombre} {nombreNivel(a.nivel).toLowerCase()}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-sm text-texto-suave">No sigue en {nuevo.anio}</span>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-texto-suave">
          {guardados === datos.estudiantes.length ? 'Todos los resultados están guardados.' : `Guardados: ${guardados} de ${datos.estudiantes.length}.`}
        </p>
        <Boton variante="primario" cargando={guardando} onClick={guardar}>
          Guardar resultados
        </Boton>
      </div>
    </div>
  );
}

export default function CambioAnio() {
  const { datos, error, cargando, recargar } = useApi('/admin/anios');
  const aulasNuevo = useApi(datos?.find((a) => a.estado === 'PREPARACION') ? `/admin/aulas?anio=${datos.find((a) => a.estado === 'PREPARACION').id}` : null);
  const [confirmar, setConfirmar] = useState(null); // 'activar' | 'eliminar'
  const [ocupado, setOcupado] = useState(false);
  const [errorActivar, setErrorActivar] = useState(null);
  const avisar = useAviso();

  if (cargando && !datos) return <Cargando texto="Cargando años escolares" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const actual = datos.find((a) => a.estado === 'ACTIVO');
  const nuevo = datos.find((a) => a.estado === 'PREPARACION');
  const aulas = aulasNuevo.datos?.aulas ?? [];

  const ejecutar = async (accion, forzar = false) => {
    setOcupado(true);
    setErrorActivar(null);
    try {
      if (accion === 'eliminar') {
        await api(`/admin/anios/${nuevo.id}`, { method: 'DELETE' });
        avisar(`Se descartó la preparación de ${nuevo.anio}`);
      } else {
        await api(`/admin/anios/${nuevo.id}/activar`, { method: 'POST', body: { forzar } });
        avisar(`El año ${nuevo.anio} está en curso. ${actual.anio} quedó cerrado.`);
      }
      setConfirmar(null);
      recargar();
    } catch (err) {
      setErrorActivar(err.message);
      setConfirmar(null);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="space-y-6">
      <Cabecera
        titulo="Cambio de año escolar"
        descripcion="Prepara el año siguiente sin detener el actual: crea el año, revisa sus aulas, decide quién pasa de grado y actívalo cuando esté listo."
      />

      {!actual && (
        <p className="text-texto-suave">
          No hay un año en curso. Créalo en{' '}
          <Link to="/admin/colegio" className="font-semibold text-acento hover:underline">
            Colegio y año
          </Link>
          .
        </p>
      )}

      {actual && (
        <>
          <Paso numero={1} titulo={nuevo ? `Año ${nuevo.anio} creado` : `Crear el año ${actual.anio + 1}`} hecho={!!nuevo}>
            {nuevo ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-texto-suave">
                  De {MESES[nuevo.mesInicio - 1]} a {MESES[nuevo.mesFin - 1]}, en {nuevo.tipoTramo === 'BIMESTRE' ? '4 bimestres' : '3 trimestres'}.{' '}
                  <Link to="/admin/colegio" className="font-semibold text-acento hover:underline">
                    Cambiar
                  </Link>
                </p>
                <Boton variante="fantasma" className="!text-peligro" onClick={() => setConfirmar('eliminar')}>
                  Descartar preparación
                </Boton>
              </div>
            ) : (
              <CrearAnio actual={actual} alCrear={recargar} />
            )}
          </Paso>

          {nuevo && (
            <>
              <Paso numero={2} titulo={`Aulas, tutores y profesores de ${nuevo.anio}`} hecho={aulas.length > 0 && aulas.every((a) => a.tutor)}>
                <p className="text-sm text-texto-suave">
                  {aulas.length} aulas: {aulas.filter((a) => !a.tutor).length} sin tutor y {aulas.filter((a) => a.cursosConProfesor < a.totalCursos).length}{' '}
                  con cursos sin profesor. Aquí también puedes importar a los estudiantes nuevos (ingresantes) en cada aula.
                </p>
                <Link
                  to={`/admin/aulas?anio=${nuevo.id}`}
                  className="mt-3 inline-flex min-h-10 items-center rounded-full border border-borde px-5 text-sm font-semibold hover:bg-superficie-2"
                >
                  Revisar aulas de {nuevo.anio}
                </Link>
              </Paso>

              <Paso numero={3} titulo={`¿Quién pasa de grado? (estudiantes de ${actual.anio})`} hecho={false}>
                <Promocion nuevo={nuevo} alGuardar={() => setErrorActivar(null)} />
              </Paso>

              <Paso numero={4} titulo={`Empezar el año ${nuevo.anio}`} hecho={false}>
                <p className="text-sm text-texto-suave">
                  Al activarlo, {actual.anio} se cierra: sus notas, ranking y beneficios quedan como historial y ya no se pueden
                  cambiar. Docentes, tutores y estudiantes verán sus aulas de {nuevo.anio}.
                </p>
                <ErrorFormulario mensaje={errorActivar} />
                <div className="mt-3 flex flex-wrap gap-2">
                  <Boton variante="primario" onClick={() => setConfirmar('activar')}>
                    Activar {nuevo.anio} y cerrar {actual.anio}
                  </Boton>
                  {errorActivar?.startsWith('Faltan') && (
                    <Boton variante="peligro" cargando={ocupado} onClick={() => ejecutar('activar', true)}>
                      Activar de todas formas
                    </Boton>
                  )}
                </div>
              </Paso>
            </>
          )}
        </>
      )}

      <Confirmar
        abierto={!!confirmar}
        titulo={confirmar === 'eliminar' ? 'Descartar el año en preparación' : `Activar ${nuevo?.anio}`}
        mensaje={
          confirmar === 'eliminar'
            ? `Se borrarán las aulas y matrículas preparadas para ${nuevo?.anio}. El año ${actual?.anio} no cambia.`
            : `Se cerrará ${actual?.anio} y empezará ${nuevo?.anio}. Esto no se puede deshacer.`
        }
        textoConfirmar={confirmar === 'eliminar' ? 'Descartar' : `Activar ${nuevo?.anio}`}
        variante={confirmar === 'eliminar' ? 'peligro' : 'primario'}
        cargando={ocupado}
        alConfirmar={() => ejecutar(confirmar)}
        alCerrar={() => setConfirmar(null)}
      />
    </div>
  );
}
