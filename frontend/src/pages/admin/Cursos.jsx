import { useState } from 'react';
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
  Filtros,
  Modal,
  erroresPorCampo,
  nombreNivel,
  useApi,
  useAviso,
} from '../../components/ui.jsx';

function FormCurso({ curso, nivel, alGuardar, alCerrar }) {
  const [nombre, setNombre] = useState(curso?.nombre ?? '');
  const [priorizado, setPriorizado] = useState(curso?.priorizado ?? false);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const avisar = useAviso();

  const guardar = async (e) => {
    e.preventDefault();
    if (nombre.trim().length < 3) {
      setErrores({ nombre: 'Mínimo 3 caracteres' });
      return;
    }
    setGuardando(true);
    setErrores({});
    setError(null);
    try {
      const body = { nombre, nivel: curso?.nivel ?? nivel, priorizado, activo: curso?.activo ?? true };
      if (curso) await api(`/admin/cursos/${curso.id}`, { method: 'PUT', body });
      else await api('/admin/cursos', { method: 'POST', body });
      avisar(curso ? 'Curso actualizado' : `${nombre.trim()} agregado a ${nombreNivel(body.nivel).toLowerCase()}`);
      alGuardar();
    } catch (err) {
      setErrores(erroresPorCampo(err));
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={guardar} noValidate className="space-y-4">
      <ErrorFormulario mensaje={error} />
      <Campo id="nombre" etiqueta="Nombre del curso" value={nombre} error={errores.nombre} onChange={(e) => setNombre(e.target.value)} />
      <Casilla
        id="priorizado"
        etiqueta="Curso priorizado"
        ayuda="Pesa doble en el promedio del mes (por ejemplo Comunicación y Matemática)."
        checked={priorizado}
        onChange={(e) => setPriorizado(e.target.checked)}
      />
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Boton type="button" onClick={alCerrar}>
          Cancelar
        </Boton>
        <Boton type="submit" variante="primario" cargando={guardando}>
          {curso ? 'Guardar cambios' : 'Agregar curso'}
        </Boton>
      </div>
    </form>
  );
}

/** Tipos de evaluación y su peso en el promedio de cada curso. */
function TiposEvaluacion() {
  const { datos, error, cargando, recargar } = useApi('/admin/tipos-evaluacion');
  const [editando, setEditando] = useState(null); // { tipo } o { tipo: null }
  const [v, setV] = useState({ nombre: '', peso: '' });
  const [errores, setErrores] = useState({});
  const [errorForm, setErrorForm] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const avisar = useAviso();

  if (cargando && !datos) return <Cargando texto="Cargando tipos de evaluación" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const activos = datos.filter((t) => t.activo);
  const total = activos.reduce((s, t) => s + t.peso, 0);
  const abrir = (tipo) => {
    setV({ nombre: tipo?.nombre ?? '', peso: tipo ? String(tipo.peso) : '' });
    setErrores({});
    setErrorForm(null);
    setEditando({ tipo });
  };

  const guardar = async (e) => {
    e.preventDefault();
    const errs = {};
    if (v.nombre.trim().length < 3) errs.nombre = 'Mínimo 3 caracteres';
    const peso = Number(v.peso);
    if (!Number.isInteger(peso) || peso < 1 || peso > 100) errs.peso = 'Entero de 1 a 100';
    setErrores(errs);
    if (Object.keys(errs).length) return;
    setOcupado(true);
    try {
      const body = { nombre: v.nombre.trim(), peso, activo: editando.tipo?.activo ?? true };
      if (editando.tipo) await api(`/admin/tipos-evaluacion/${editando.tipo.id}`, { method: 'PUT', body });
      else await api('/admin/tipos-evaluacion', { method: 'POST', body });
      avisar(editando.tipo ? 'Tipo actualizado: los promedios ya usan el peso nuevo' : `${body.nombre} agregado`);
      setEditando(null);
      recargar();
    } catch (err) {
      setErrores(erroresPorCampo(err));
      setErrorForm(err.message);
    } finally {
      setOcupado(false);
    }
  };

  const cambiarActivo = async (t) => {
    setOcupado(true);
    try {
      await api(`/admin/tipos-evaluacion/${t.id}`, { method: 'PUT', body: { nombre: t.nombre, peso: t.peso, activo: !t.activo } });
      avisar(t.activo ? `${t.nombre} ya no se usará en evaluaciones nuevas` : `${t.nombre} se vuelve a usar`);
      recargar();
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setOcupado(false);
    }
  };

  return (
    <section className="tarjeta p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="text-lg font-bold">Tipos de evaluación</h2>
          <p className="mt-1 text-sm text-texto-suave">
            El promedio de un curso primero promedia cada tipo y luego los combina según su peso. Los pesos son relativos:
            si en un mes no hubo examen, se reparten entre los demás.
          </p>
        </div>
        <Boton onClick={() => abrir(null)}>Agregar tipo</Boton>
      </div>
      <ul className="mt-5 space-y-3">
        {datos.map((t) => (
          <li key={t.id} className={`grid gap-2 sm:grid-cols-[12rem_1fr_auto] sm:items-center ${t.activo ? '' : 'text-texto-suave'}`}>
            <span className="font-semibold">
              {t.nombre}
              {!t.activo && <span className="ml-2 text-xs font-normal">(ya no se usa)</span>}
            </span>
            <span className="flex items-center gap-3">
              <span className="h-2 flex-1 rounded-full bg-superficie-2" aria-hidden>
                <span className="block h-full rounded-full bg-acento" style={{ width: t.activo && total ? `${(t.peso / total) * 100}%` : '0%' }} />
              </span>
              <span className="w-28 text-right text-sm tabular-nums">
                peso {t.peso}
                {t.activo && total ? ` (${Math.round((t.peso / total) * 100)} %)` : ''}
              </span>
            </span>
            <span className="flex gap-1">
              <Boton variante="fantasma" onClick={() => abrir(t)}>
                Editar
              </Boton>
              <Boton variante="fantasma" disabled={ocupado} onClick={() => cambiarActivo(t)}>
                {t.activo ? 'Dejar de usar' : 'Volver a usar'}
              </Boton>
            </span>
          </li>
        ))}
      </ul>

      <Modal abierto={!!editando} alCerrar={() => setEditando(null)} titulo={editando?.tipo ? 'Editar tipo de evaluación' : 'Nuevo tipo de evaluación'}>
        {editando && (
          <form onSubmit={guardar} noValidate className="space-y-4">
            <ErrorFormulario mensaje={errorForm} />
            <Campo id="nombreTipo" etiqueta="Nombre" placeholder="Ej. Práctica calificada" value={v.nombre} error={errores.nombre} onChange={(e) => setV((p) => ({ ...p, nombre: e.target.value }))} />
            <Campo
              id="pesoTipo"
              etiqueta="Peso"
              inputMode="numeric"
              value={v.peso}
              error={errores.peso}
              ayuda="De 1 a 100. Por ejemplo: pruebas 40, tareas 20, exposiciones 15, examen 25."
              onChange={(e) => setV((p) => ({ ...p, peso: e.target.value }))}
            />
            {editando.tipo && <p className="text-sm text-texto-suave">Cambiar el peso recalcula los promedios de todo el año.</p>}
            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Boton type="button" onClick={() => setEditando(null)}>
                Cancelar
              </Boton>
              <Boton type="submit" variante="primario" cargando={ocupado}>
                Guardar
              </Boton>
            </div>
          </form>
        )}
      </Modal>
    </section>
  );
}

export default function Cursos() {
  const colegio = useApi('/admin/colegio');
  const { datos, error, cargando, recargar } = useApi('/admin/cursos');
  const [nivelElegido, setNivel] = useState(null);
  const [formulario, setFormulario] = useState(null);
  const [aBorrar, setABorrar] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const avisar = useAviso();

  if (cargando || colegio.cargando) return <Cargando texto="Cargando cursos" />;
  if (error || colegio.error) return <CajaError error={error || colegio.error} alReintentar={recargar} />;

  const niveles = ['PRIMARIA', 'SECUNDARIA'].filter((n) =>
    n === 'PRIMARIA' ? colegio.datos?.tienePrimaria !== false : colegio.datos?.tieneSecundaria !== false,
  );
  const nivel = nivelElegido ?? niveles[0];
  const lista = datos.filter((c) => c.nivel === nivel);

  const cambiarActivo = async (c) => {
    setOcupado(true);
    try {
      await api(`/admin/cursos/${c.id}`, { method: 'PUT', body: { nombre: c.nombre, nivel: c.nivel, priorizado: c.priorizado, activo: !c.activo } });
      avisar(c.activo ? `${c.nombre} ya no se dictará; su historial se conserva` : `${c.nombre} se vuelve a dictar`);
      recargar();
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setOcupado(false);
    }
  };

  const borrar = async () => {
    setOcupado(true);
    try {
      await api(`/admin/cursos/${aBorrar.id}`, { method: 'DELETE' });
      avisar(`${aBorrar.nombre} eliminado`);
      setABorrar(null);
      recargar();
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="space-y-6">
      <Cabecera
        titulo="Cursos y evaluaciones"
        descripcion="Los cursos que se dictan en cada nivel y los tipos de evaluación con su peso. Los cursos priorizados pesan doble en el promedio del mes y en el ranking."
      >
        <Boton variante="primario" onClick={() => setFormulario({ curso: null })}>
          Agregar curso
        </Boton>
      </Cabecera>

      {niveles.length > 1 && (
        <Filtros etiqueta="Nivel" valor={nivel} alCambiar={setNivel} opciones={niveles.map((n) => ({ valor: n, texto: nombreNivel(n) }))} />
      )}

      <div className="tarjeta overflow-hidden">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-texto-suave">
            <tr className="border-b border-borde">
              <th scope="col" className="px-4 py-3.5 font-semibold">Curso</th>
              <th scope="col" className="hidden px-4 py-3.5 font-semibold sm:table-cell">Pruebas registradas</th>
              <th scope="col" className="px-3 py-3.5 text-right font-semibold">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {lista.map((c) => (
              <tr key={c.id} className={`border-b border-borde/70 ${c.activo ? '' : 'text-texto-suave'}`}>
                <td className="px-4 py-3">
                  <span className="font-semibold">{c.nombre}</span>
                  <span className="mt-1 flex flex-wrap gap-1.5">
                    {c.priorizado && (
                      <span className="rounded-full bg-acento-suave px-2 py-0.5 text-xs font-semibold text-acento-suave-texto">Priorizado</span>
                    )}
                    {!c.activo && <span className="rounded-full bg-superficie-2 px-2 py-0.5 text-xs font-semibold">Ya no se dicta</span>}
                  </span>
                </td>
                <td className="hidden px-4 py-3 tabular-nums sm:table-cell">{c.pruebas}</td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap justify-end gap-1">
                    <Boton variante="fantasma" onClick={() => setFormulario({ curso: c })}>
                      Editar
                    </Boton>
                    <Boton variante="fantasma" disabled={ocupado} onClick={() => cambiarActivo(c)}>
                      {c.activo ? 'Dejar de dictar' : 'Volver a dictar'}
                    </Boton>
                    {c.pruebas === 0 && (
                      <Boton variante="fantasma" className="!text-peligro" onClick={() => setABorrar(c)}>
                        Eliminar
                      </Boton>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {lista.length === 0 && (
              <tr>
                <td colSpan={3} className="px-3 py-6 text-center text-texto-suave">
                  Todavía no hay cursos de {nombreNivel(nivel).toLowerCase()}.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <TiposEvaluacion />

      <Modal abierto={!!formulario} alCerrar={() => setFormulario(null)} titulo={formulario?.curso ? 'Editar curso' : `Nuevo curso de ${nombreNivel(nivel).toLowerCase()}`}>
        {formulario && (
          <FormCurso
            curso={formulario.curso}
            nivel={nivel}
            alCerrar={() => setFormulario(null)}
            alGuardar={() => {
              setFormulario(null);
              recargar();
            }}
          />
        )}
      </Modal>

      <Confirmar
        abierto={!!aBorrar}
        titulo="Eliminar curso"
        mensaje={aBorrar ? `Se eliminará ${aBorrar.nombre} y se quitará de las aulas donde estaba asignado.` : ''}
        textoConfirmar="Eliminar curso"
        cargando={ocupado}
        alConfirmar={borrar}
        alCerrar={() => setABorrar(null)}
      />
    </div>
  );
}
