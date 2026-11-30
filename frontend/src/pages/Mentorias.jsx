import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { api } from '../api.js';
import { Boton, CajaError, Campo, Cargando, Casilla, Confirmar, ErrorFormulario, Modal, Selector, erroresPorCampo, fechaCorta, useApi, useAviso } from '../components/ui.jsx';
import { IconoMas } from '../components/Iconos.jsx';

const SEGUIMIENTO = {
  AL_DIA: { texto: 'Al día', clase: 'bg-acento-suave text-acento-suave-texto' },
  ATRASADA: { texto: 'Sin sesión reciente', clase: 'bg-peligro-suave text-peligro' },
  SIN_SESIONES: { texto: 'Sin sesiones', clase: 'bg-peligro-suave text-peligro' },
};
const AVANCE = { BIEN: 'Le fue bien', REGULAR: 'Regular', DIFICIL: 'Le costó' };

function FormPareja({ aula, datos, inicial, alGuardar, alCerrar }) {
  const [v, setV] = useState({
    mentorId: inicial?.mentorId ? String(inicial.mentorId) : '',
    mentoreadoId: inicial?.mentoreadoId ? String(inicial.mentoreadoId) : '',
    cursoId: inicial?.cursoId ? String(inicial.cursoId) : '',
    objetivo: inicial?.curso ? `Subir su promedio en ${inicial.curso}` : '',
  });
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);

  const guardar = async (e) => {
    e.preventDefault();
    setErrores({});
    setError(null);
    if (!v.mentorId || !v.mentoreadoId) return setError('Elige al mentor y al compañero que acompañará.');
    setGuardando(true);
    try {
      await api(`/aulas/${aula.id}/mentorias`, {
        method: 'POST',
        body: { mentorId: Number(v.mentorId), mentoreadoId: Number(v.mentoreadoId), cursoId: v.cursoId ? Number(v.cursoId) : null, objetivo: v.objetivo },
      });
      alGuardar();
    } catch (err) {
      setErrores(erroresPorCampo(err));
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };
  const cambiar = (campo) => (e) => setV((p) => ({ ...p, [campo]: e.target.value }));
  return (
    <form onSubmit={guardar} noValidate className="space-y-4">
      <ErrorFormulario mensaje={error} />
      <Selector id="mentor" etiqueta="Mentor (del Top 5)" value={v.mentorId} onChange={cambiar('mentorId')}>
        <option value="">Elige un estudiante</option>
        {datos.estudiantes.map((e) => (
          <option key={e.id} value={e.id}>
            {e.nombre}
          </option>
        ))}
      </Selector>
      <Selector id="mentoreado" etiqueta="Compañero que acompaña" value={v.mentoreadoId} onChange={cambiar('mentoreadoId')}>
        <option value="">Elige un estudiante</option>
        {datos.estudiantes.map((e) => (
          <option key={e.id} value={e.id}>
            {e.nombre}
          </option>
        ))}
      </Selector>
      <Selector id="curso-mentoria" etiqueta="Curso (opcional)" value={v.cursoId} onChange={cambiar('cursoId')}>
        <option value="">Sin un curso en particular</option>
        {datos.cursos.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nombre}
          </option>
        ))}
      </Selector>
      <Campo id="objetivo" etiqueta="Objetivo" maxLength={200} value={v.objetivo} error={errores.objetivo} onChange={cambiar('objetivo')} />
      <p className="text-xs text-texto-suave">Se reúnen una vez por semana. Cada mentor acompaña a {datos.maxPorMentor} compañeros como máximo.</p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Boton type="button" onClick={alCerrar}>
          Cancelar
        </Boton>
        <Boton type="submit" variante="primario" cargando={guardando}>
          Formar pareja
        </Boton>
      </div>
    </form>
  );
}

function Sesiones({ mentoria, hoy, soloLectura, alCambiar }) {
  const { datos, error, cargando, recargar } = useApi(`/mentorias/${mentoria.id}/sesiones`);
  const [v, setV] = useState({ fecha: hoy, tema: '', asistio: true, avance: 'BIEN', nota: '' });
  const [errores, setErrores] = useState({});
  const [errorForm, setErrorForm] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const avisar = useAviso();

  const guardar = async (e) => {
    e.preventDefault();
    setErrores({});
    setErrorForm(null);
    if (v.tema.trim().length < 3) return setErrores({ tema: 'Escribe qué trabajaron' });
    setGuardando(true);
    try {
      await api(`/mentorias/${mentoria.id}/sesiones`, { method: 'POST', body: { ...v, avance: v.asistio ? v.avance : null } });
      avisar('Sesión registrada');
      setV((p) => ({ ...p, tema: '', nota: '' }));
      recargar();
      alCambiar();
    } catch (err) {
      setErrores(erroresPorCampo(err));
      setErrorForm(err.message);
    } finally {
      setGuardando(false);
    }
  };
  const borrar = async (s) => {
    try {
      await api(`/sesiones-mentoria/${s.id}`, { method: 'DELETE' });
      recargar();
      alCambiar();
    } catch (err) {
      avisar(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <p className="text-sm text-texto-suave">
        {mentoria.mentor} acompaña a {mentoria.mentoreado}
        {mentoria.curso ? ` en ${mentoria.curso}` : ''}. {mentoria.objetivo}.
      </p>
      {!soloLectura && mentoria.estado === 'ACTIVA' && (
        <form onSubmit={guardar} noValidate className="space-y-4 rounded-2xl bg-superficie-2 p-4">
          <h3 className="text-sm font-bold">Registrar sesión</h3>
          <ErrorFormulario mensaje={errorForm} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="fecha-sesion" etiqueta="Fecha" type="date" max={hoy} value={v.fecha} error={errores.fecha} onChange={(e) => setV((p) => ({ ...p, fecha: e.target.value }))} />
            <Selector id="avance" etiqueta="Cómo le fue" value={v.avance} disabled={!v.asistio} onChange={(e) => setV((p) => ({ ...p, avance: e.target.value }))}>
              {Object.entries(AVANCE).map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
            </Selector>
          </div>
          <Campo id="tema-sesion" etiqueta="Qué trabajaron" maxLength={120} value={v.tema} error={errores.tema} onChange={(e) => setV((p) => ({ ...p, tema: e.target.value }))} />
          <Campo id="nota-sesion" etiqueta="Nota (opcional)" maxLength={300} value={v.nota} onChange={(e) => setV((p) => ({ ...p, nota: e.target.value }))} />
          <Casilla id="asistio" etiqueta="Los dos asistieron" checked={v.asistio} onChange={(e) => setV((p) => ({ ...p, asistio: e.target.checked }))} />
          <Boton type="submit" variante="primario" cargando={guardando}>
            Guardar sesión
          </Boton>
        </form>
      )}
      <div>
        <h3 className="mb-2 text-sm font-bold">Sesiones</h3>
        {cargando && !datos ? (
          <Cargando texto="Cargando sesiones" />
        ) : error ? (
          <CajaError error={error} alReintentar={recargar} />
        ) : datos.sesiones.length === 0 ? (
          <p className="text-sm text-texto-suave">Todavía no hay sesiones registradas.</p>
        ) : (
          <ul className="divide-y divide-borde/70">
            {datos.sesiones.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span>
                  <span className="font-semibold tabular-nums">{fechaCorta(s.fecha)}</span> {s.tema}
                  <span className="block text-xs text-texto-suave">
                    {s.asistio ? AVANCE[s.avance] ?? 'Asistieron' : 'No se reunieron'}
                    {s.nota ? `. ${s.nota}` : ''}
                  </span>
                </span>
                {!soloLectura && (
                  <Boton variante="fantasma" className="!text-peligro" onClick={() => borrar(s)}>
                    Borrar
                  </Boton>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function TarjetaMentoria({ m, hoy, alSesiones, alTerminar, soloLectura }) {
  const seg = m.seguimiento ? SEGUIMIENTO[m.seguimiento] : null;
  return (
    <li className="tarjeta flex flex-col p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-bold">{m.mentoreado}</p>
          <p className="text-sm text-texto-suave">
            Con {m.mentor}
            {m.curso ? `, en ${m.curso}` : ''}
          </p>
        </div>
        {seg ? (
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${seg.clase}`}>{seg.texto}</span>
        ) : (
          <span className="rounded-full bg-superficie-2 px-2.5 py-1 text-xs font-semibold">Terminada</span>
        )}
      </div>
      <p className="mt-2 text-sm">{m.objetivo}.</p>
      <p className="mt-1 text-xs text-texto-suave">
        Desde el {fechaCorta(m.inicio)}
        {m.fin ? ` hasta el ${fechaCorta(m.fin)}` : ''}. {m.asistidas} de {m.sesiones} {m.sesiones === 1 ? 'sesión' : 'sesiones'} con los dos
        {m.ultimaSesion ? `, la última el ${fechaCorta(m.ultimaSesion)}` : ''}.
        {m.seguimiento === 'ATRASADA' && ' Pasaron más de 10 días sin reunirse.'}
      </p>
      <div className="mt-auto flex flex-wrap justify-end gap-2 pt-3">
        {!soloLectura && m.estado === 'ACTIVA' && (
          <Boton variante="fantasma" onClick={() => alTerminar(m)}>
            Terminar
          </Boton>
        )}
        <Boton variante={m.estado === 'ACTIVA' && !soloLectura ? 'secundario' : 'fantasma'} onClick={() => alSesiones(m)}>
          {m.estado === 'ACTIVA' && !soloLectura ? 'Registrar sesión' : 'Ver sesiones'}
        </Boton>
      </div>
    </li>
  );
}

// Pestaña del aula: mentoría par con seguimiento de sesiones (HU-33)
export default function Mentorias() {
  const { aula, soloLectura } = useOutletContext();
  const { datos, error, cargando, recargar } = useApi(`/aulas/${aula.id}/mentorias`);
  const [formulario, setFormulario] = useState(null); // { inicial }
  const [sesiones, setSesiones] = useState(null);
  const [terminar, setTerminar] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const avisar = useAviso();

  if (cargando && !datos) return <Cargando texto="Cargando mentorías" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const activas = datos.mentorias.filter((m) => m.estado === 'ACTIVA');
  const terminadas = datos.mentorias.filter((m) => m.estado === 'TERMINADA');

  const confirmarTerminar = async () => {
    setOcupado(true);
    try {
      await api(`/mentorias/${terminar.id}`, { method: 'PUT', body: { estado: 'TERMINADA' } });
      avisar('Mentoría terminada');
      setTerminar(null);
      recargar();
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="tarjeta flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="max-w-2xl">
          <h2 className="font-bold">Mentoría par</h2>
          <p className="mt-1 text-sm text-texto-suave">
            Un estudiante del Top 5 acompaña a un compañero de la Zona Impulso una vez por semana. Registra cada sesión para ver si se
            están reuniendo y cómo les va.
          </p>
        </div>
        {!soloLectura && (
          <Boton variante="primario" onClick={() => setFormulario({ inicial: null })}>
            <IconoMas />
            Nueva pareja
          </Boton>
        )}
      </section>

      {!soloLectura && datos.sugerencias.length > 0 && (
        <section className="tarjeta p-5 sm:p-6">
          <h2 className="font-bold">Parejas sugeridas</h2>
          <p className="mt-1 text-sm text-texto-suave">
            Con los beneficios que aprobaste: "Rol de mentor par" y "Mentor asignado". A cada uno le toca el mentor que mejor va en su curso más bajo.
          </p>
          <ul className="mt-3 divide-y divide-borde/70">
            {datos.sugerencias.map((s) => (
              <li key={`${s.mentorId}-${s.mentoreadoId}`} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span>
                  <span className="font-semibold">{s.mentor}</span> acompañaría a <span className="font-semibold">{s.mentoreado}</span>
                  {s.curso && <span className="text-texto-suave"> en {s.curso}</span>}
                </span>
                <Boton variante="fantasma" className="!text-acento" onClick={() => setFormulario({ inicial: s })}>
                  Formar pareja
                </Boton>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-lg font-bold">Activas ({activas.length})</h2>
        {activas.length === 0 ? (
          <p className="text-sm text-texto-suave">No hay mentorías activas.</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {activas.map((m) => (
              <TarjetaMentoria key={m.id} m={m} hoy={datos.hoy} soloLectura={soloLectura} alSesiones={setSesiones} alTerminar={setTerminar} />
            ))}
          </ul>
        )}
      </section>

      {terminadas.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Terminadas ({terminadas.length})</h2>
          <ul className="grid gap-4 md:grid-cols-2">
            {terminadas.map((m) => (
              <TarjetaMentoria key={m.id} m={m} hoy={datos.hoy} soloLectura={soloLectura} alSesiones={setSesiones} alTerminar={setTerminar} />
            ))}
          </ul>
        </section>
      )}

      <Modal abierto={!!formulario} alCerrar={() => setFormulario(null)} titulo="Nueva pareja de mentoría">
        {formulario && (
          <FormPareja
            aula={aula}
            datos={datos}
            inicial={formulario.inicial}
            alCerrar={() => setFormulario(null)}
            alGuardar={() => {
              setFormulario(null);
              avisar('Pareja formada');
              recargar();
            }}
          />
        )}
      </Modal>
      <Modal abierto={!!sesiones} alCerrar={() => setSesiones(null)} titulo="Sesiones de mentoría" ancho="max-w-2xl">
        {sesiones && <Sesiones mentoria={sesiones} hoy={datos.hoy} soloLectura={soloLectura} alCambiar={recargar} />}
      </Modal>
      <Confirmar
        abierto={!!terminar}
        titulo="Terminar mentoría"
        mensaje={terminar ? `${terminar.mentor} dejará de acompañar a ${terminar.mentoreado}. Sus sesiones quedan guardadas.` : ''}
        textoConfirmar="Terminar"
        cargando={ocupado}
        alConfirmar={confirmarTerminar}
        alCerrar={() => setTerminar(null)}
      />
    </div>
  );
}
