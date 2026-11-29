import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '../../api.js';
import {
  Boton,
  Cabecera,
  CajaError,
  Campo,
  Cargando,
  Confirmar,
  ErrorFormulario,
  Filtros,
  Modal,
  Selector,
  erroresPorCampo,
  nombreNivel,
  useApi,
  useAviso,
} from '../../components/ui.jsx';

const ESTADO_ANIO = { ACTIVO: 'en curso', PREPARACION: 'en preparación', CERRADO: 'cerrado' };

function OpcionesDocentes({ docentes, vacio }) {
  return (
    <>
      <option value="">{vacio}</option>
      {docentes.map((d) => (
        <option key={d.id} value={d.id}>
          {d.nombre}
        </option>
      ))}
    </>
  );
}

function FormAula({ aula, anio, niveles, docentes, alGuardar, alCerrar }) {
  const [v, setV] = useState({
    nivel: aula?.nivel ?? niveles[0],
    grado: aula?.grado ?? 1,
    seccion: aula?.seccion ?? 'A',
    tutorId: aula?.tutorId ?? '',
  });
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const avisar = useAviso();
  const conEstudiantes = aula?.estudiantes > 0;
  const grados = v.nivel === 'PRIMARIA' ? 6 : 5;

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setErrores({});
    setError(null);
    try {
      const body = { anioId: anio.id, nivel: v.nivel, grado: Number(v.grado), seccion: v.seccion, tutorId: v.tutorId ? Number(v.tutorId) : null };
      const r = aula ? await api(`/admin/aulas/${aula.id}`, { method: 'PUT', body }) : await api('/admin/aulas', { method: 'POST', body });
      avisar(aula ? `Aula ${r.nombre} actualizada` : `Aula ${r.nombre} creada`);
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
      <div className="grid gap-4 sm:grid-cols-3">
        <Selector
          id="nivel"
          etiqueta="Nivel"
          value={v.nivel}
          disabled={conEstudiantes}
          onChange={(e) => setV((p) => ({ ...p, nivel: e.target.value, grado: Math.min(p.grado, e.target.value === 'PRIMARIA' ? 6 : 5) }))}
        >
          {niveles.map((n) => (
            <option key={n} value={n}>
              {nombreNivel(n)}
            </option>
          ))}
        </Selector>
        <Selector id="grado" etiqueta="Grado" value={v.grado} error={errores.grado} disabled={conEstudiantes} onChange={(e) => setV((p) => ({ ...p, grado: e.target.value }))}>
          {Array.from({ length: grados }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              {i + 1}.°
            </option>
          ))}
        </Selector>
        <Campo
          id="seccion"
          etiqueta="Sección"
          value={v.seccion}
          error={errores.seccion}
          maxLength={3}
          onChange={(e) => setV((p) => ({ ...p, seccion: e.target.value.toUpperCase() }))}
        />
      </div>
      {conEstudiantes && <p className="text-xs text-texto-suave">El aula ya tiene estudiantes: solo cambia su sección o su tutor.</p>}
      <Selector id="tutor" etiqueta="Tutor(a) del aula" value={v.tutorId} onChange={(e) => setV((p) => ({ ...p, tutorId: e.target.value }))}>
        <OpcionesDocentes docentes={docentes} vacio="Sin tutor por ahora" />
      </Selector>
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Boton type="button" onClick={alCerrar}>
          Cancelar
        </Boton>
        <Boton type="submit" variante="primario" cargando={guardando}>
          {aula ? 'Guardar cambios' : 'Crear aula'}
        </Boton>
      </div>
    </form>
  );
}

/** Quién dicta cada curso en el aula. */
function Profesores({ aula, docentes, alGuardar, alCerrar }) {
  const { datos, error, cargando } = useApi(`/admin/aulas/${aula.id}/asignaciones`);
  const [cambios, setCambios] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [errorGuardar, setErrorGuardar] = useState(null);
  const avisar = useAviso();

  if (cargando) return <Cargando texto="Cargando cursos" />;
  if (error) return <CajaError error={error} />;

  const valor = (c) => (c.cursoId in cambios ? cambios[c.cursoId] : (c.docenteId ?? ''));
  const tutorParaTodos = () => setCambios(Object.fromEntries(datos.cursos.map((c) => [c.cursoId, aula.tutorId ?? ''])));

  const guardar = async () => {
    setGuardando(true);
    setErrorGuardar(null);
    try {
      const asignaciones = Object.entries(cambios).map(([cursoId, docenteId]) => ({
        cursoId: Number(cursoId),
        docenteId: docenteId ? Number(docenteId) : null,
      }));
      await api(`/admin/aulas/${aula.id}/asignaciones`, { method: 'PUT', body: { asignaciones } });
      avisar(`Profesores de ${aula.nombre} guardados`);
      alGuardar();
    } catch (err) {
      setErrorGuardar(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-4">
      <ErrorFormulario mensaje={errorGuardar} />
      {aula.nivel === 'PRIMARIA' && aula.tutorId && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-superficie-2 px-4 py-3 text-sm">
          <span>En primaria el tutor suele dictar casi todos los cursos.</span>
          <Boton variante="fantasma" onClick={tutorParaTodos}>
            Asignar todo a {aula.tutor}
          </Boton>
        </div>
      )}
      <ul className="space-y-3">
        {datos.cursos.map((c) => (
          <li key={c.cursoId} className="grid items-center gap-2 sm:grid-cols-[1fr_16rem]">
            <label htmlFor={`curso-${c.cursoId}`} className="text-sm font-medium">
              {c.curso}
              {c.priorizado && <span className="ml-2 text-xs font-semibold text-acento">Priorizado</span>}
            </label>
            <select
              id={`curso-${c.cursoId}`}
              value={valor(c)}
              onChange={(e) => setCambios((p) => ({ ...p, [c.cursoId]: e.target.value }))}
              className="min-h-11 w-full rounded-xl border border-borde bg-superficie px-3"
            >
              <OpcionesDocentes docentes={docentes} vacio="Sin profesor" />
            </select>
          </li>
        ))}
      </ul>
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Boton onClick={alCerrar}>Cancelar</Boton>
        <Boton variante="primario" cargando={guardando} disabled={!Object.keys(cambios).length} onClick={guardar}>
          Guardar profesores
        </Boton>
      </div>
    </div>
  );
}

function TarjetaAula({ aula, editable, alEditar, alProfesores, alBorrar }) {
  const completos = aula.cursosConProfesor >= aula.totalCursos;
  return (
    <article className="tarjeta flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xl font-bold">Aula {aula.nombre}</p>
          <p className={`text-sm ${aula.tutor ? 'text-texto-suave' : 'font-semibold text-peligro'}`}>
            {aula.tutor ? `Tutoría: ${aula.tutor}` : 'Sin tutor asignado'}
          </p>
        </div>
        <span className="rounded-full bg-superficie-2 px-3 py-1 text-xs font-semibold tabular-nums">{aula.estudiantes} estudiantes</span>
      </div>
      <p className={`mt-3 text-sm ${completos ? 'text-texto-suave' : 'font-semibold text-peligro'}`}>
        Cursos con profesor: {aula.cursosConProfesor} de {aula.totalCursos}
      </p>
      <div className="mt-auto flex flex-wrap gap-1 pt-4">
        {editable && (
          <>
            <Boton variante="fantasma" onClick={alEditar}>
              Editar
            </Boton>
            <Boton variante="fantasma" onClick={alProfesores}>
              Profesores
            </Boton>
          </>
        )}
        <Link
          to={`/aulas/${aula.id}/estudiantes`}
          className="inline-flex min-h-10 items-center rounded-full px-5 text-sm font-semibold text-texto-suave hover:bg-superficie-2 hover:text-texto"
        >
          Estudiantes
        </Link>
        {editable && aula.estudiantes === 0 && (
          <Boton variante="fantasma" className="!text-peligro" onClick={alBorrar}>
            Eliminar
          </Boton>
        )}
      </div>
    </article>
  );
}

export default function Aulas() {
  const [params, setParams] = useSearchParams();
  const anios = useApi('/admin/anios');
  const personal = useApi('/admin/personal');
  const colegio = useApi('/admin/colegio');
  const abiertos = anios.datos?.filter((a) => a.estado !== 'CERRADO') ?? [];
  const anio = abiertos.find((a) => String(a.id) === params.get('anio')) ?? abiertos.find((a) => a.estado === 'ACTIVO') ?? abiertos[0];
  const lista = useApi(anio ? `/admin/aulas?anio=${anio.id}` : null);
  const [formulario, setFormulario] = useState(null);
  const [profesoresDe, setProfesoresDe] = useState(null);
  const [aBorrar, setABorrar] = useState(null);
  const [borrando, setBorrando] = useState(false);
  const avisar = useAviso();

  if (anios.cargando || personal.cargando || colegio.cargando || (anio && lista.cargando && !lista.datos)) return <Cargando texto="Cargando aulas" />;
  const fallo = anios.error || personal.error || colegio.error || lista.error;
  if (fallo) return <CajaError error={fallo} alReintentar={() => (anios.recargar(), lista.recargar())} />;

  if (!anio) {
    return (
      <div className="space-y-4">
        <Cabecera titulo="Aulas y profesores" />
        <p className="text-texto-suave">
          Primero crea el año escolar en{' '}
          <Link to="/admin/colegio" className="font-semibold text-acento hover:underline">
            Colegio y año
          </Link>
          .
        </p>
      </div>
    );
  }

  const docentes = personal.datos.filter((p) => p.activo);
  const niveles = ['PRIMARIA', 'SECUNDARIA'].filter((n) => (n === 'PRIMARIA' ? colegio.datos?.tienePrimaria !== false : colegio.datos?.tieneSecundaria !== false));
  const aulas = lista.datos?.aulas ?? [];
  const sinTutor = aulas.filter((a) => !a.tutor).length;
  const sinProfesor = aulas.filter((a) => a.cursosConProfesor < a.totalCursos).length;

  const borrar = async () => {
    setBorrando(true);
    try {
      await api(`/admin/aulas/${aBorrar.id}`, { method: 'DELETE' });
      avisar(`Aula ${aBorrar.nombre} eliminada`);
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
      <Cabecera titulo="Aulas y profesores" descripcion="Las aulas de cada año con su tutor(a) y el profesor de cada curso.">
        <Boton variante="primario" onClick={() => setFormulario({ aula: null })}>
          Nueva aula
        </Boton>
      </Cabecera>

      <div className="flex flex-wrap items-center gap-4">
        {abiertos.length > 1 && (
          <Filtros
            etiqueta="Año escolar"
            valor={anio.id}
            alCambiar={(id) => setParams({ anio: String(id) }, { replace: true })}
            opciones={abiertos.map((a) => ({ valor: a.id, texto: `${a.anio} (${ESTADO_ANIO[a.estado]})` }))}
          />
        )}
        {(sinTutor > 0 || sinProfesor > 0) && (
          <p className="text-sm text-texto-suave">
            Por completar: {sinTutor > 0 && `${sinTutor} ${sinTutor === 1 ? 'aula' : 'aulas'} sin tutor`}
            {sinTutor > 0 && sinProfesor > 0 && ' y '}
            {sinProfesor > 0 && `${sinProfesor} con cursos sin profesor`}.
          </p>
        )}
      </div>

      {aulas.length === 0 && <p className="text-texto-suave">El año {anio.anio} todavía no tiene aulas.</p>}
      {niveles.map((n) => {
        const delNivel = aulas.filter((a) => a.nivel === n);
        if (!delNivel.length) return null;
        return (
          <section key={n}>
            <h2 className="mb-4 text-lg font-bold">{nombreNivel(n)}</h2>
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {delNivel.map((a) => (
                <li key={a.id}>
                  <TarjetaAula
                    aula={a}
                    editable
                    alEditar={() => setFormulario({ aula: a })}
                    alProfesores={() => setProfesoresDe(a)}
                    alBorrar={() => setABorrar(a)}
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <Modal abierto={!!formulario} alCerrar={() => setFormulario(null)} titulo={formulario?.aula ? `Editar aula ${formulario.aula.nombre}` : `Nueva aula de ${anio.anio}`}>
        {formulario && (
          <FormAula
            aula={formulario.aula}
            anio={anio}
            niveles={niveles}
            docentes={docentes}
            alCerrar={() => setFormulario(null)}
            alGuardar={() => {
              setFormulario(null);
              lista.recargar();
            }}
          />
        )}
      </Modal>

      <Modal abierto={!!profesoresDe} alCerrar={() => setProfesoresDe(null)} titulo={profesoresDe ? `Profesores de ${profesoresDe.nombre} ${nombreNivel(profesoresDe.nivel).toLowerCase()}` : ''}>
        {profesoresDe && (
          <Profesores
            aula={profesoresDe}
            docentes={docentes}
            alCerrar={() => setProfesoresDe(null)}
            alGuardar={() => {
              setProfesoresDe(null);
              lista.recargar();
            }}
          />
        )}
      </Modal>

      <Confirmar
        abierto={!!aBorrar}
        titulo="Eliminar aula"
        mensaje={aBorrar ? `Se eliminará el aula ${aBorrar.nombre} de ${nombreNivel(aBorrar.nivel).toLowerCase()} y sus profesores asignados.` : ''}
        textoConfirmar="Eliminar aula"
        cargando={borrando}
        alConfirmar={borrar}
        alCerrar={() => setABorrar(null)}
      />
    </div>
  );
}
