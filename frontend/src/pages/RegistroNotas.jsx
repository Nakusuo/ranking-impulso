import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { api } from '../api.js';
import {
  Boton,
  CajaError,
  Campo,
  Cargando,
  Confirmar,
  ErrorFormulario,
  Filtros,
  Modal,
  Selector,
  fechaCorta,
  nombreNivel,
  uno,
  useApi,
  useAviso,
} from '../components/ui.jsx';
import { IconoMas } from '../components/Iconos.jsx';
import { calificacionLiteral, claseLiteral, mesesTramo, nombreTramo, promedioPorTipos } from '../components/calificacion.js';

const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
const pad = (n) => String(n).padStart(2, '0');

/** Texto de una celda → nota (0-20), null (vacía) o undefined (inválida). */
function leerNota(texto) {
  const t = String(texto ?? '').trim();
  if (t === '') return null;
  const n = Number(t);
  return Number.isInteger(n) && n >= 0 && n <= 20 ? n : undefined;
}

/** Nueva evaluación o editar una existente (tipo, fecha y tema). */
function FormEvaluacion({ evaluacion, tipos, tramo, periodos, aulaId, cursoId, alGuardar, alBorrar, alCerrar }) {
  const anio = periodos[0]?.anio;
  const desde = `${anio}-${pad(tramo.mesInicio)}-01`;
  const hasta = `${anio}-${pad(tramo.mesFin)}-${new Date(anio, tramo.mesFin, 0).getDate()}`;
  const hoyStr = hoy();
  const [v, setV] = useState({
    tipoId: evaluacion?.tipoId ?? tipos.find((t) => t.activo)?.id ?? '',
    fecha: evaluacion?.fecha ?? (hoyStr >= desde && hoyStr <= hasta ? hoyStr : desde),
    tema: evaluacion?.tema ?? '',
  });
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const avisar = useAviso();

  const guardar = async (e) => {
    e.preventDefault();
    const errs = {};
    if (v.tema.trim().length < 3) errs.tema = 'Escribe el tema (mínimo 3 caracteres)';
    if (!v.fecha || v.fecha < desde || v.fecha > hasta) errs.fecha = `La fecha debe estar entre ${fechaCorta(desde)} y ${fechaCorta(hasta)}`;
    setErrores(errs);
    if (Object.keys(errs).length) return;
    setGuardando(true);
    setError(null);
    try {
      const body = { tipoId: Number(v.tipoId), fecha: v.fecha, tema: v.tema.trim() };
      const r = evaluacion
        ? await api(`/pruebas/${evaluacion.id}`, { method: 'PUT', body })
        : await api('/pruebas', { method: 'POST', body: { ...body, aulaId, cursoId } });
      avisar(evaluacion ? 'Evaluación actualizada' : 'Evaluación agregada: ya puedes escribir las notas');
      alGuardar(r);
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={guardar} noValidate className="space-y-4">
      <ErrorFormulario mensaje={error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Selector id="tipo" etiqueta="Tipo de evaluación" value={v.tipoId} onChange={(e) => setV((p) => ({ ...p, tipoId: e.target.value }))}>
          {tipos
            .filter((t) => t.activo || t.id === evaluacion?.tipoId)
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre} (peso {t.peso})
              </option>
            ))}
        </Selector>
        <Campo id="fecha" etiqueta="Fecha" type="date" min={desde} max={hasta} value={v.fecha} error={errores.fecha} onChange={(e) => setV((p) => ({ ...p, fecha: e.target.value }))} />
      </div>
      <Campo id="tema" etiqueta="Tema" placeholder="Ej. Ecuaciones lineales" value={v.tema} error={errores.tema} onChange={(e) => setV((p) => ({ ...p, tema: e.target.value }))} />
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:items-center sm:justify-between">
        {evaluacion ? (
          <Boton type="button" variante="fantasma" className="!text-peligro" onClick={alBorrar}>
            Eliminar evaluación
          </Boton>
        ) : (
          <span />
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Boton type="button" onClick={alCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" variante="primario" cargando={guardando}>
            {evaluacion ? 'Guardar cambios' : 'Agregar evaluación'}
          </Boton>
        </div>
      </div>
    </form>
  );
}

/** Pedir a la dirección el cambio de una nota de un bimestre cerrado. */
function FormCorreccion({ celda, alGuardar, alCerrar }) {
  const [nota, setNota] = useState(celda.nota != null ? String(celda.nota) : '');
  const [motivo, setMotivo] = useState('');
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const avisar = useAviso();

  const enviar = async (e) => {
    e.preventDefault();
    const n = leerNota(nota);
    const errs = {};
    if (n === undefined) errs.nota = 'Entero de 0 a 20, o vacío para quitar la nota';
    else if (n === celda.nota) errs.nota = 'Es igual a la nota actual';
    if (motivo.trim().length < 10) errs.motivo = 'Explica el motivo (mínimo 10 caracteres)';
    setErrores(errs);
    if (Object.keys(errs).length) return;
    setGuardando(true);
    setError(null);
    try {
      await api('/correcciones', { method: 'POST', body: { pruebaId: celda.pruebaId, estudianteId: celda.estudiante.id, notaNueva: n, motivo: motivo.trim() } });
      avisar('Pedido enviado a la dirección');
      alGuardar();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <p className="text-sm text-texto-suave">
        El {celda.tramo} ya está cerrado. La nota de {celda.estudiante.nombres} cambia cuando la dirección apruebe el pedido.
      </p>
      <ErrorFormulario mensaje={error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-1 text-sm font-medium">Nota actual</p>
          <p className="flex min-h-11 items-center text-lg font-bold tabular-nums">{celda.nota ?? 'Sin nota'}</p>
        </div>
        <Campo id="notaNueva" etiqueta="Nota correcta" inputMode="numeric" value={nota} error={errores.nota} onChange={(e) => setNota(e.target.value)} />
      </div>
      <div>
        <label htmlFor="motivo" className="mb-1 block text-sm font-medium">
          Motivo
        </label>
        <textarea
          id="motivo"
          rows={3}
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          aria-invalid={errores.motivo ? 'true' : undefined}
          placeholder="Ej. Se sumó mal la pregunta 4 del examen"
          className={`block w-full rounded-xl border bg-superficie px-3.5 py-2.5 text-base ${errores.motivo ? 'border-peligro' : 'border-borde'}`}
        />
        {errores.motivo && <p className="mt-1 text-sm text-peligro">{errores.motivo}</p>}
      </div>
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Boton type="button" onClick={alCerrar}>
          Cancelar
        </Boton>
        <Boton type="submit" variante="primario" cargando={guardando}>
          Enviar pedido
        </Boton>
      </div>
    </form>
  );
}

export default function RegistroNotas() {
  const { aulaId, cursoId } = useParams();
  const [params, setParams] = useSearchParams();
  const tramoElegido = params.get('tramo');
  const mes = params.get('mes');
  const consulta = useApi(
    `/registro-notas?aula=${aulaId}&curso=${cursoId}${tramoElegido ? `&tramo=${tramoElegido}` : mes ? `&mes=${mes}` : ''}`,
  );
  const { datos, error, cargando, recargar } = consulta;

  // Copia local de las notas para escribir sin esperar a la API: { estudianteId: { pruebaId: nota } }
  const [notas, setNotas] = useState({});
  const [borradores, setBorradores] = useState({}); // "est-prueba" → texto que se está escribiendo
  const [estadoCelda, setEstadoCelda] = useState({}); // "est-prueba" → 'guardando' | 'error'
  const [formEval, setFormEval] = useState(null); // { evaluacion } o { evaluacion: null }
  const [aBorrar, setABorrar] = useState(null);
  const [borrando, setBorrando] = useState(false);
  const [correccion, setCorreccion] = useState(null);
  const tabla = useRef(null);
  const avisar = useAviso();

  useEffect(() => {
    if (datos) {
      setNotas(Object.fromEntries(datos.estudiantes.map((e) => [e.id, { ...e.notas }])));
      setBorradores({});
      setEstadoCelda({});
    }
  }, [datos]);

  const pesos = useMemo(() => Object.fromEntries((datos?.tipos ?? []).map((t) => [t.id, t.peso])), [datos]);
  const tipoDe = useMemo(() => new Map((datos?.evaluaciones ?? []).map((e) => [e.id, e.tipoId])), [datos]);

  if (cargando && !datos) return <Cargando texto="Cargando registro de notas" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { info, tramos, tramo, tipos, evaluaciones, estudiantes, correcciones, periodos } = datos;
  const editable = info.puedeEditar && !tramo.cerrado;
  const pideCorreccion = info.puedeEditar && tramo.cerrado;
  const nombreTipo = Object.fromEntries(tipos.map((t) => [t.id, t.nombre]));
  const pendiente = new Map(correcciones.map((c) => [`${c.estudianteId}-${c.pruebaId}`, c]));
  const elegirTramo = (n) => setParams({ tramo: String(n) }, { replace: true });

  const promedioDe = (estId) =>
    promedioPorTipos(
      Object.entries(notas[estId] ?? {}).map(([pid, nota]) => ({ nota, tipoId: tipoDe.get(Number(pid)) })),
      pesos,
    );

  const guardarCelda = async (est, pruebaId) => {
    const clave = `${est.id}-${pruebaId}`;
    if (!(clave in borradores)) return;
    const nota = leerNota(borradores[clave]);
    const anterior = notas[est.id]?.[pruebaId] ?? null;
    if (nota === undefined) {
      setEstadoCelda((p) => ({ ...p, [clave]: 'error' }));
      avisar('La nota debe ser un entero de 0 a 20', 'error');
      return;
    }
    setBorradores(({ [clave]: _, ...resto }) => resto);
    if (nota === anterior) return;
    // Se muestra al instante; si la API falla, se vuelve a la nota anterior
    setNotas((p) => ({ ...p, [est.id]: { ...p[est.id], [pruebaId]: nota ?? undefined } }));
    setEstadoCelda((p) => ({ ...p, [clave]: 'guardando' }));
    try {
      await api(`/pruebas/${pruebaId}/notas`, { method: 'PATCH', body: { notas: [{ estudianteId: est.id, nota }] } });
      setEstadoCelda(({ [clave]: _, ...resto }) => resto);
    } catch (err) {
      setNotas((p) => ({ ...p, [est.id]: { ...p[est.id], [pruebaId]: anterior ?? undefined } }));
      setEstadoCelda((p) => ({ ...p, [clave]: 'error' }));
      avisar(err.message, 'error');
    }
  };

  // Moverse como en una hoja de cálculo: flechas, Enter (abajo) y Escape (deshacer lo escrito)
  const mover = (e, fila, col, est, pruebaId) => {
    const destinos = { ArrowUp: [fila - 1, col], ArrowDown: [fila + 1, col], Enter: [fila + 1, col], ArrowLeft: [fila, col - 1], ArrowRight: [fila, col + 1] };
    if (e.key === 'Escape') {
      setBorradores(({ [`${est.id}-${pruebaId}`]: _, ...resto }) => resto);
      return;
    }
    const destino = destinos[e.key];
    if (!destino) return;
    const input = e.currentTarget;
    // Izquierda y derecha solo saltan de celda si el cursor está en el borde del texto
    if (e.key === 'ArrowLeft' && input.selectionStart > 0) return;
    if (e.key === 'ArrowRight' && input.selectionEnd < input.value.length) return;
    e.preventDefault();
    const siguiente = tabla.current?.querySelector(`[data-celda="${destino[0]}-${destino[1]}"]`);
    if (siguiente) {
      siguiente.focus();
      siguiente.select?.();
    } else {
      guardarCelda(est, pruebaId);
    }
  };

  const borrarEvaluacion = async () => {
    setBorrando(true);
    try {
      await api(`/pruebas/${aBorrar.id}`, { method: 'DELETE' });
      avisar('Evaluación eliminada');
      setABorrar(null);
      setFormEval(null);
      recargar();
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setBorrando(false);
    }
  };

  const conNotas = (pid) => estudiantes.filter((e) => notas[e.id]?.[pid] != null).length;

  return (
    <div className="space-y-5">
      <div>
        {params.get('desde') === 'notas' ? (
          <Link to={`/aulas/${aulaId}/notas`} className="text-sm font-semibold text-texto-suave hover:text-texto">
            Volver a las notas del aula
          </Link>
        ) : (
          <Link to="/cursos" className="text-sm font-semibold text-texto-suave hover:text-texto">
            Volver a mis cursos
          </Link>
        )}
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-acento">
              Aula {info.aula}, {nombreNivel(info.nivel).toLowerCase()}
            </p>
            <h1 className="text-3xl font-bold">{info.curso}</h1>
            <p className="text-sm text-texto-suave">Profesor(a): {info.docente ?? 'sin asignar'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/cursos/${aulaId}/${info.cursoId}/aula`}
              className="inline-flex min-h-10 items-center rounded-full border border-borde bg-superficie px-5 text-sm font-semibold hover:bg-superficie-2"
            >
              Ver estudiantes del aula
            </Link>
            {editable && (
              <Boton variante="primario" onClick={() => setFormEval({ evaluacion: null })}>
                <IconoMas />
                Nueva evaluación
              </Boton>
            )}
          </div>
        </div>
      </div>

      <Filtros
        etiqueta="Bimestre o trimestre"
        valor={tramo.numero}
        alCambiar={elegirTramo}
        opciones={tramos.map((t) => ({ valor: t.numero, texto: `${nombreTramo(t)}${t.cerrado ? ', cerrado' : ''}` }))}
      />

      <section className="tarjeta flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
        <p>
          <span className="font-semibold">{nombreTramo(tramo)}</span>, de {mesesTramo(tramo)}.{' '}
          {tramo.cerrado
            ? pideCorreccion
              ? 'Está cerrado: toca una nota para pedir su corrección a la dirección.'
              : 'Está cerrado.'
            : editable
              ? 'Escribe la nota y pasa a la siguiente con Enter o las flechas: se guarda sola.'
              : 'Solo el profesor del curso registra sus notas.'}
        </p>
        <p className="text-texto-suave">
          Pesos: {tipos.filter((t) => t.activo).map((t) => `${t.nombre} ${t.peso}`).join(', ')}
        </p>
      </section>

      {evaluaciones.length === 0 ? (
        <div className="tarjeta p-8 text-center">
          <p className="font-semibold">Todavía no hay evaluaciones en el {nombreTramo(tramo).toLowerCase()}.</p>
          <p className="mt-1 text-sm text-texto-suave">Cada evaluación es una columna del registro: una prueba, una tarea, una exposición o el examen.</p>
          {editable && (
            <Boton variante="primario" className="mt-4" onClick={() => setFormEval({ evaluacion: null })}>
              <IconoMas />
              Agregar la primera
            </Boton>
          )}
        </div>
      ) : (
        <div className="tarjeta overflow-x-auto" ref={tabla}>
          <table className="w-full min-w-max border-separate border-spacing-0 text-sm">
            <thead className="text-xs text-texto-suave">
              <tr>
                <th scope="col" className="sticky left-0 z-20 border-b border-borde bg-superficie py-3 pl-5 pr-3 text-left font-semibold">
                  Estudiante
                </th>
                {evaluaciones.map((ev) => (
                  <th key={ev.id} scope="col" className="w-20 border-b border-borde px-1 py-2 align-bottom font-semibold">
                    <button
                      type="button"
                      disabled={!editable}
                      onClick={() => setFormEval({ evaluacion: ev })}
                      title={`${nombreTipo[ev.tipoId]}: ${ev.tema}, ${fechaCorta(ev.fecha)}. ${conNotas(ev.id)} de ${estudiantes.length} con nota`}
                      className="block w-full rounded-lg px-1 py-1 text-center hover:enabled:bg-superficie-2 disabled:cursor-default"
                    >
                      <span className="block truncate text-texto">{nombreTipo[ev.tipoId]?.split(' ')[0]}</span>
                      <span className="block font-normal tabular-nums">{fechaCorta(ev.fecha)}</span>
                    </button>
                  </th>
                ))}
                <th scope="col" className="border-b border-l border-borde px-3 py-3 text-right font-semibold">
                  Promedio
                </th>
                <th scope="col" className="border-b border-borde py-3 pl-2 pr-5 text-center font-semibold">
                  Letra
                </th>
              </tr>
            </thead>
            <tbody>
              {estudiantes.map((est, fila) => {
                const promedio = promedioDe(est.id);
                const letra = calificacionLiteral(promedio);
                return (
                  <tr key={est.id} className="group">
                    <th scope="row" className="sticky left-0 z-10 border-b border-borde/70 bg-superficie py-1.5 pl-5 pr-3 text-left font-semibold group-hover:bg-superficie-2">
                      <span className="mr-2 text-xs font-normal tabular-nums text-texto-suave">{fila + 1}</span>
                      {est.apellidos}, {est.nombres}
                    </th>
                    {evaluaciones.map((ev, col) => {
                      const clave = `${est.id}-${ev.id}`;
                      const nota = notas[est.id]?.[ev.id];
                      const estado = estadoCelda[clave];
                      const pedido = pendiente.get(clave);
                      const etiqueta = `${est.nombres} ${est.apellidos}, ${nombreTipo[ev.tipoId]} del ${fechaCorta(ev.fecha)}`;
                      if (!editable) {
                        return (
                          <td key={ev.id} className="border-b border-borde/70 px-1 py-1 text-center group-hover:bg-superficie-2/60">
                            <button
                              type="button"
                              disabled={!pideCorreccion || !!pedido}
                              onClick={() => setCorreccion({ estudiante: est, pruebaId: ev.id, nota: nota ?? null, tramo: nombreTramo(tramo).toLowerCase() })}
                              aria-label={`${etiqueta}: ${nota ?? 'sin nota'}${pedido ? ', corrección pendiente' : pideCorreccion ? '. Pedir corrección' : ''}`}
                              title={pedido ? `Corrección pendiente: ${pedido.notaNueva ?? 'quitar nota'}` : undefined}
                              className={`h-9 w-14 rounded-lg tabular-nums enabled:hover:bg-acento-suave disabled:cursor-default ${
                                nota != null && nota <= 10 ? 'font-bold text-peligro' : nota == null ? 'text-texto-suave' : ''
                              } ${pedido ? 'underline decoration-dotted underline-offset-4' : ''}`}
                            >
                              {nota ?? '-'}
                            </button>
                          </td>
                        );
                      }
                      return (
                        <td key={ev.id} className="border-b border-borde/70 px-1 py-1 text-center group-hover:bg-superficie-2/60">
                          <input
                            data-celda={`${fila}-${col}`}
                            inputMode="numeric"
                            autoComplete="off"
                            maxLength={2}
                            aria-label={etiqueta}
                            aria-invalid={estado === 'error' ? 'true' : undefined}
                            value={clave in borradores ? borradores[clave] : (nota ?? '')}
                            onChange={(e) => setBorradores((p) => ({ ...p, [clave]: e.target.value.replace(/[^0-9]/g, '') }))}
                            onFocus={(e) => e.target.select()}
                            onBlur={() => guardarCelda(est, ev.id)}
                            onKeyDown={(e) => mover(e, fila, col, est, ev.id)}
                            className={`h-9 w-14 rounded-lg border text-center text-base tabular-nums transition-colors focus:border-acento focus:bg-superficie ${
                              estado === 'error'
                                ? 'border-peligro bg-peligro-suave'
                                : estado === 'guardando'
                                  ? 'border-borde bg-superficie-2'
                                  : 'border-transparent bg-transparent hover:border-borde'
                            } ${nota != null && nota <= 10 && !(clave in borradores) ? 'font-bold text-peligro' : ''}`}
                          />
                        </td>
                      );
                    })}
                    <td className="border-b border-l border-borde/70 px-3 py-1.5 text-right font-bold tabular-nums group-hover:bg-superficie-2/60">
                      {promedio != null ? uno(promedio) : <span className="font-normal text-texto-suave">Sin notas</span>}
                    </td>
                    <td className="border-b border-borde/70 py-1.5 pl-2 pr-5 text-center group-hover:bg-superficie-2/60">
                      {letra && <span className={`inline-block min-w-9 rounded-full px-2 py-0.5 text-xs font-bold ${claseLiteral(letra)}`}>{letra}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {evaluaciones.length > 0 && (
        <p className="text-xs text-texto-suave">
          En rojo, notas de 10 o menos. El promedio combina los tipos según su peso; la letra sale del promedio redondeado
          (AD 18 a 20, A 14 a 17, B 11 a 13, C 0 a 10).{editable && ' Toca el encabezado de una columna para editarla o eliminarla.'}
        </p>
      )}

      <Modal abierto={!!formEval} alCerrar={() => setFormEval(null)} titulo={formEval?.evaluacion ? 'Editar evaluación' : 'Nueva evaluación'}>
        {formEval && (
          <FormEvaluacion
            evaluacion={formEval.evaluacion}
            tipos={tipos}
            tramo={tramo}
            periodos={periodos}
            aulaId={Number(aulaId)}
            cursoId={Number(cursoId)}
            alCerrar={() => setFormEval(null)}
            alBorrar={() => setABorrar(formEval.evaluacion)}
            alGuardar={() => {
              setFormEval(null);
              recargar();
            }}
          />
        )}
      </Modal>

      <Modal abierto={!!correccion} alCerrar={() => setCorreccion(null)} titulo="Pedir corrección de nota">
        {correccion && (
          <FormCorreccion
            celda={correccion}
            alCerrar={() => setCorreccion(null)}
            alGuardar={() => {
              setCorreccion(null);
              recargar();
            }}
          />
        )}
      </Modal>

      <Confirmar
        abierto={!!aBorrar}
        titulo="Eliminar evaluación"
        mensaje={aBorrar ? `Se eliminará "${aBorrar.tema}" del ${fechaCorta(aBorrar.fecha)} con sus ${conNotas(aBorrar.id)} notas. No se puede deshacer.` : ''}
        textoConfirmar="Eliminar"
        cargando={borrando}
        alConfirmar={borrarEvaluacion}
        alCerrar={() => setABorrar(null)}
      />
    </div>
  );
}
