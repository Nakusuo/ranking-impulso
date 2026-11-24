import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import {
  Boton,
  CajaError,
  Campo,
  Cargando,
  Confirmar,
  Modal,
  fechaCorta,
  nombreMes,
  nombreMesTitulo,
  nombreNivel,
  uno,
  useApi,
  useAviso,
} from '../components/ui.jsx';
import { IconoMas } from '../components/Iconos.jsx';

/** Fecha por defecto: hoy si cae en el mes elegido; si no, el primer día hábil del mes. */
function fechaInicial(periodo) {
  const hoy = new Date();
  if (hoy.getFullYear() === periodo.anio && hoy.getMonth() + 1 === periodo.mes) {
    return `${periodo.anio}-${String(periodo.mes).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  }
  return `${periodo.anio}-${String(periodo.mes).padStart(2, '0')}-02`;
}

function FormPrueba({ prueba, estudiantes, periodo, aulaId, cursoId, semanasUsadas, soloLectura, alGuardar, alCerrar }) {
  const libre = [1, 2, 3, 4, 5].find((s) => !semanasUsadas.includes(s)) ?? 5;
  const [semana, setSemana] = useState(String(prueba?.semana ?? libre));
  const [fecha, setFecha] = useState(prueba?.fecha ?? fechaInicial(periodo));
  const [tema, setTema] = useState(prueba?.tema ?? '');
  const [notas, setNotas] = useState(() =>
    Object.fromEntries(estudiantes.map((e) => [e.id, e.nota != null ? String(e.nota) : ''])),
  );
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const avisar = useAviso();

  const conNota = Object.values(notas).filter((n) => n !== '').length;
  const [desde, hasta] = [`${periodo.anio}-${String(periodo.mes).padStart(2, '0')}-01`, `${periodo.anio}-${String(periodo.mes).padStart(2, '0')}-31`];

  // Enter pasa al siguiente estudiante, como en una hoja de cálculo
  const siguiente = (e, i) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    document.getElementById(`nota-${estudiantes[i + 1]?.id}`)?.focus();
  };

  const guardar = async (e) => {
    e.preventDefault();
    const errs = {};
    if (tema.trim().length < 3) errs.tema = 'Escribe el tema (mínimo 3 caracteres)';
    if (!fecha || fecha < desde || fecha > hasta) errs.fecha = `La fecha debe estar en ${nombreMes(periodo)}`;
    if (!prueba && semanasUsadas.includes(Number(semana))) errs.semana = 'Ya hay una prueba en esa semana';
    const lista = [];
    for (const est of estudiantes) {
      const t = notas[est.id];
      if (t === '') continue;
      const n = Number(t);
      if (!Number.isInteger(n) || n < 0 || n > 20) errs[`nota-${est.id}`] = 'De 0 a 20';
      else lista.push({ estudianteId: est.id, nota: n });
    }
    setErrores(errs);
    setErrorGeneral(null);
    if (Object.keys(errs).length) {
      const primero = ['semana', 'fecha', 'tema', ...estudiantes.map((x) => `nota-${x.id}`)].find((k) => errs[k]);
      document.getElementById(primero)?.focus();
      return;
    }
    setGuardando(true);
    try {
      const cuerpo = { semana: Number(semana), fecha, tema: tema.trim(), notas: lista };
      if (prueba) await api(`/pruebas/${prueba.id}`, { method: 'PUT', body: cuerpo });
      else await api('/pruebas', { method: 'POST', body: { ...cuerpo, aulaId, cursoId, periodoId: periodo.id } });
      avisar(`Prueba de la semana ${semana} guardada con ${lista.length} notas`);
      alGuardar();
    } catch (err) {
      setErrorGeneral(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={guardar} noValidate className="space-y-5">
      <fieldset disabled={soloLectura} className="contents">
      {errorGeneral && (
        <p role="alert" className="rounded-xl bg-peligro-suave px-4 py-3 text-sm text-peligro">
          {errorGeneral}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-[8rem_10rem_1fr]">
        <label className="text-sm">
          <span className="mb-1 block font-medium">Semana</span>
          <select
            id="semana"
            value={semana}
            onChange={(e) => setSemana(e.target.value)}
            className={`min-h-11 w-full rounded-xl border bg-superficie px-3 text-base ${errores.semana ? 'border-peligro' : 'border-borde'}`}
          >
            {[1, 2, 3, 4, 5].map((s) => (
              <option key={s} value={s}>
                Semana {s}
              </option>
            ))}
          </select>
          {errores.semana && <span className="mt-1 block text-sm text-peligro">{errores.semana}</span>}
        </label>
        <Campo id="fecha" etiqueta="Fecha" type="date" min={desde} max={hasta} value={fecha} error={errores.fecha} onChange={(e) => setFecha(e.target.value)} />
        <Campo id="tema" etiqueta="Tema evaluado" placeholder="Ej. Ecuaciones lineales" value={tema} error={errores.tema} onChange={(e) => setTema(e.target.value)} />
      </div>

      <fieldset>
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <legend className="font-semibold">Notas (0 a 20)</legend>
          <span className="text-sm text-texto-suave tabular-nums">
            {conNota} de {estudiantes.length} con nota
          </span>
        </div>
        <p className="mb-3 text-xs text-texto-suave">Deja vacío a quien no rindió la prueba. Enter pasa al siguiente estudiante.</p>
        <ol className="divide-y divide-borde/70 rounded-2xl border border-borde">
          {estudiantes.map((est, i) => (
            <li key={est.id} className="flex items-center justify-between gap-3 px-4 py-2">
              <label htmlFor={`nota-${est.id}`} className="min-w-0 text-sm">
                <span className="mr-2 text-texto-suave tabular-nums">{i + 1}</span>
                {est.apellidos}, {est.nombres}
              </label>
              <div className="shrink-0 text-right">
                <input
                  id={`nota-${est.id}`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={20}
                  value={notas[est.id]}
                  onKeyDown={(e) => siguiente(e, i)}
                  onChange={(e) => setNotas((p) => ({ ...p, [est.id]: e.target.value }))}
                  aria-invalid={errores[`nota-${est.id}`] ? 'true' : undefined}
                  className={`h-10 w-20 rounded-xl border bg-superficie px-3 text-center text-base tabular-nums ${
                    errores[`nota-${est.id}`] ? 'border-peligro' : 'border-borde'
                  }`}
                />
                {errores[`nota-${est.id}`] && <span className="block text-xs text-peligro">{errores[`nota-${est.id}`]}</span>}
              </div>
            </li>
          ))}
        </ol>
      </fieldset>

      </fieldset>
      <div className="sticky -bottom-5 -mx-6 flex flex-col-reverse gap-2 border-t border-borde bg-superficie px-6 pb-5 pt-4 sm:flex-row sm:justify-end">
        <Boton type="button" onClick={alCerrar}>
          {soloLectura ? 'Cerrar' : 'Cancelar'}
        </Boton>
        {!soloLectura && (
          <Boton type="submit" variante="primario" cargando={guardando}>
            Guardar prueba
          </Boton>
        )}
      </div>
    </form>
  );
}

export default function PruebasCurso() {
  const { usuario } = useAuth();
  const { aulaId, cursoId } = useParams();
  const [params, setParams] = useSearchParams();
  const periodos = useApi('/periodos');
  const periodo = periodos.datos?.find((p) => String(p.id) === params.get('periodo')) ?? periodos.datos?.[0];
  const lista = useApi(periodo ? `/pruebas?aula=${aulaId}&curso=${cursoId}&periodo=${periodo.id}` : null);
  const [editando, setEditando] = useState(null); // { prueba, estudiantes } o { nueva: true }
  const [cargandoPrueba, setCargandoPrueba] = useState(null);
  const [aBorrar, setABorrar] = useState(null);
  const [borrando, setBorrando] = useState(false);
  const avisar = useAviso();

  if (periodos.cargando || (lista.cargando && !lista.datos)) return <Cargando texto="Cargando pruebas" />;
  if (periodos.error || lista.error) return <CajaError error={periodos.error || lista.error} alReintentar={lista.recargar} />;

  const { info, pruebas, estudiantes, totalEstudiantes } = lista.datos;
  const semanasUsadas = pruebas.map((p) => p.semana);

  const abrirEdicion = async (p) => {
    setCargandoPrueba(p.id);
    try {
      const completa = await api(`/pruebas/${p.id}`);
      setEditando({ prueba: completa, estudiantes: completa.estudiantes });
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setCargandoPrueba(null);
    }
  };

  const borrar = async () => {
    setBorrando(true);
    try {
      await api(`/pruebas/${aBorrar.id}`, { method: 'DELETE' });
      avisar(`Prueba de la semana ${aBorrar.semana} eliminada`);
      setABorrar(null);
      lista.recargar();
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setBorrando(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        {usuario.rol === 'DOCENTE' || params.get('desde') !== 'notas' ? (
          <Link to={usuario.rol === 'DOCENTE' ? '/' : '/cursos'} className="text-sm font-semibold text-texto-suave hover:text-texto">
            Volver a mis cursos
          </Link>
        ) : (
          <Link to={`/aulas/${aulaId}/notas?periodo=${periodo.id}`} className="text-sm font-semibold text-texto-suave hover:text-texto">
            Volver a las notas del aula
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
          <label className="flex items-center gap-3 text-sm">
            <span className="font-semibold text-texto-suave">Mes</span>
            <select
              value={periodo.id}
              onChange={(e) => setParams((p) => ({ ...Object.fromEntries(p), periodo: e.target.value }), { replace: true })}
              className="min-h-11 rounded-full border-0 bg-superficie pl-4 pr-10 text-base font-semibold shadow-tarjeta"
            >
              {periodos.datos.map((p) => (
                <option key={p.id} value={p.id}>
                  {nombreMesTitulo(p)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <section className="tarjeta overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-borde px-6 py-4">
          <div>
            <h2 className="font-bold">Pruebas semanales de {nombreMes(periodo)}</h2>
            <p className="text-xs text-texto-suave">
              {pruebas.length} {pruebas.length === 1 ? 'prueba registrada' : 'pruebas registradas'}, {totalEstudiantes} estudiantes
            </p>
          </div>
          {info.puedeEditar && pruebas.length < 5 && (
            <Boton variante="primario" onClick={() => setEditando({ nueva: true })}>
              <IconoMas className="size-4" />
              Registrar prueba
            </Boton>
          )}
        </div>

        {pruebas.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-texto-suave">Aún no hay pruebas registradas este mes.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-texto-suave">
              <tr className="border-b border-borde">
                <th scope="col" className="py-3 pl-6 pr-2 font-semibold">Semana</th>
                <th scope="col" className="px-2 py-3 font-semibold">Tema</th>
                <th scope="col" className="hidden px-2 py-3 text-right font-semibold sm:table-cell">Con nota</th>
                <th scope="col" className="hidden px-2 py-3 text-right font-semibold md:table-cell">10 o menos</th>
                <th scope="col" className="px-2 py-3 text-right font-semibold">Promedio</th>
                <th scope="col" className="py-3 pl-2 pr-6">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {pruebas.map((p) => (
                <tr key={p.id} className="border-b border-borde/70 last:border-0">
                  <td className="py-3 pl-6 pr-2">
                    <span className="font-bold">Semana {p.semana}</span>
                    <span className="block text-xs text-texto-suave">{fechaCorta(p.fecha)}</span>
                  </td>
                  <td className="px-2 py-3">{p.tema}</td>
                  <td className="hidden px-2 py-3 text-right tabular-nums sm:table-cell">
                    {p.conNota} de {totalEstudiantes}
                  </td>
                  <td className="hidden px-2 py-3 text-right tabular-nums md:table-cell">{p.desaprobados}</td>
                  <td className="px-2 py-3 text-right font-bold tabular-nums">{p.promedio != null ? uno(p.promedio) : 'Sin notas'}</td>
                  <td className="py-2 pl-2 pr-6 text-right">
                    <div className="flex justify-end gap-1">
                      <Boton variante="fantasma" cargando={cargandoPrueba === p.id} onClick={() => abrirEdicion(p)}>
                        {info.puedeEditar ? 'Editar' : 'Ver'}
                      </Boton>
                      {info.puedeEditar && (
                        <Boton variante="fantasma" className="!text-peligro" onClick={() => setABorrar(p)}>
                          Eliminar
                        </Boton>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <Modal
        abierto={!!editando}
        alCerrar={() => setEditando(null)}
        titulo={editando?.prueba ? `${info.curso}, semana ${editando.prueba.semana}` : `Nueva prueba de ${info.curso}`}
        ancho="max-w-2xl"
      >
        {editando && (
          <FormPrueba
            prueba={editando.prueba}
            estudiantes={editando.estudiantes ?? estudiantes.map((e) => ({ ...e, nota: null }))}
            periodo={periodo}
            aulaId={Number(aulaId)}
            cursoId={Number(cursoId)}
            semanasUsadas={semanasUsadas.filter((s) => s !== editando.prueba?.semana)}
            soloLectura={!info.puedeEditar}
            alCerrar={() => setEditando(null)}
            alGuardar={() => {
              setEditando(null);
              lista.recargar();
            }}
          />
        )}
      </Modal>

      <Confirmar
        abierto={!!aBorrar}
        titulo="Eliminar prueba"
        mensaje={aBorrar ? `Se borrará la prueba de la semana ${aBorrar.semana} (${aBorrar.tema}) con todas sus notas. El promedio del mes se recalculará.` : ''}
        textoConfirmar="Eliminar prueba"
        cargando={borrando}
        alConfirmar={borrar}
        alCerrar={() => setABorrar(null)}
      />
    </div>
  );
}
