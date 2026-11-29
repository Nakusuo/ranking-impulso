import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { api } from '../api.js';
import { Boton, CajaError, Campo, Cargando, ErrorFormulario, Selector, erroresPorCampo, useApi, useAviso } from '../components/ui.jsx';

const fecha = (iso) => new Date(iso).toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function NuevoMensaje({ aula, estudiantes, alEnviar }) {
  const [v, setV] = useState({ para: '', asunto: '', cuerpo: '' });
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const avisar = useAviso();

  const enviar = async (e) => {
    e.preventDefault();
    const errs = {};
    if (v.asunto.trim().length < 3) errs.asunto = 'Escribe el asunto';
    if (v.cuerpo.trim().length < 10) errs.cuerpo = 'Escribe el mensaje (mínimo 10 caracteres)';
    setErrores(errs);
    if (Object.keys(errs).length) return;
    setEnviando(true);
    setError(null);
    try {
      await api(`/aulas/${aula.id}/mensajes`, {
        method: 'POST',
        body: { estudianteId: v.para ? Number(v.para) : null, asunto: v.asunto.trim(), cuerpo: v.cuerpo.trim() },
      });
      avisar(v.para ? 'Mensaje enviado a la familia' : `Mensaje enviado a las familias de ${aula.nombre}`);
      setV({ para: '', asunto: '', cuerpo: '' });
      alEnviar();
    } catch (err) {
      setErrores(erroresPorCampo(err));
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={enviar} noValidate className="tarjeta space-y-4 p-6">
      <h2 className="font-bold">Escribir a las familias</h2>
      <ErrorFormulario mensaje={error} />
      <Selector id="para" etiqueta="Para" value={v.para} onChange={(e) => setV((p) => ({ ...p, para: e.target.value }))}>
        <option value="">Todas las familias del aula {aula.nombre}</option>
        {estudiantes.map((e) => (
          <option key={e.id} value={e.id} disabled={!e.apoderados.length}>
            Familia de {e.apellidos}, {e.nombres}
            {e.apoderados.length ? '' : ' (sin apoderado)'}
          </option>
        ))}
      </Selector>
      <Campo id="asunto" etiqueta="Asunto" maxLength={120} value={v.asunto} error={errores.asunto} onChange={(e) => setV((p) => ({ ...p, asunto: e.target.value }))} />
      <div>
        <label htmlFor="cuerpo" className="mb-1 block text-sm font-medium">
          Mensaje
        </label>
        <textarea
          id="cuerpo"
          rows={5}
          maxLength={2000}
          value={v.cuerpo}
          onChange={(e) => setV((p) => ({ ...p, cuerpo: e.target.value }))}
          aria-invalid={errores.cuerpo ? 'true' : undefined}
          className={`block w-full rounded-xl border bg-superficie px-3.5 py-2.5 text-base ${errores.cuerpo ? 'border-peligro' : 'border-borde'}`}
        />
        <p className={`mt-1 text-xs ${errores.cuerpo ? 'text-peligro' : 'text-texto-suave'}`}>
          {errores.cuerpo ?? `${v.cuerpo.length} de 2000 caracteres. Las familias lo ven en su portal y tú ves quién lo leyó.`}
        </p>
      </div>
      <div className="flex justify-end">
        <Boton type="submit" variante="primario" cargando={enviando}>
          Enviar mensaje
        </Boton>
      </div>
    </form>
  );
}

export default function Familias() {
  const { aula, soloLectura } = useOutletContext();
  const familias = useApi(`/aulas/${aula.id}/familias`);
  const mensajes = useApi(`/aulas/${aula.id}/mensajes`);
  const [busqueda, setBusqueda] = useState('');

  if ((familias.cargando && !familias.datos) || (mensajes.cargando && !mensajes.datos)) return <Cargando texto="Cargando familias" />;
  if (familias.error || mensajes.error) {
    return <CajaError error={familias.error || mensajes.error} alReintentar={() => (familias.recargar(), mensajes.recargar())} />;
  }

  const estudiantes = familias.datos;
  const sinApoderado = estudiantes.filter((e) => !e.apoderados.length).length;
  const q = busqueda.trim().toLowerCase();
  const visibles = q
    ? estudiantes.filter((e) => `${e.nombres} ${e.apellidos} ${e.apoderados.map((a) => a.nombre).join(' ')}`.toLowerCase().includes(q))
    : estudiantes;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {!soloLectura && <NuevoMensaje aula={aula} estudiantes={estudiantes} alEnviar={mensajes.recargar} />}

        <section className="tarjeta p-6">
          <h2 className="font-bold">Mensajes enviados</h2>
          {mensajes.datos.length === 0 ? (
            <p className="mt-3 text-sm text-texto-suave">Todavía no hay mensajes para las familias de esta aula.</p>
          ) : (
            <ul className="mt-3 divide-y divide-borde/70">
              {mensajes.datos.map((m) => (
                <li key={m.id} className="py-3">
                  <details>
                    <summary className="flex cursor-pointer list-none flex-wrap items-baseline justify-between gap-2">
                      <span className="font-semibold">{m.asunto}</span>
                      <span className="text-xs tabular-nums text-texto-suave">
                        Leído por {m.leidos} de {m.destinatarios}
                      </span>
                    </summary>
                    <p className="mt-1 text-xs text-texto-suave">
                      {m.para ? `Para la familia de ${m.para}` : 'Para todas las familias'}, {fecha(m.creadoEn)}, por {m.autor}
                    </p>
                    <p className="mt-2 whitespace-pre-line text-sm">{m.cuerpo}</p>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Apoderados del aula</h2>
            <p className="text-sm text-texto-suave">
              {sinApoderado ? `${sinApoderado} ${sinApoderado === 1 ? 'estudiante no tiene' : 'estudiantes no tienen'} apoderado: pídele a la dirección que lo registre.` : 'Todos los estudiantes tienen apoderado.'}
            </p>
          </div>
          <div className="sm:w-72">
            <Campo id="buscarFamilia" etiqueta="Buscar" type="search" placeholder="Estudiante o apoderado" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          </div>
        </div>
        <div className="tarjeta overflow-hidden">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-texto-suave">
              <tr className="border-b border-borde">
                <th scope="col" className="px-5 py-3 font-semibold">Estudiante</th>
                <th scope="col" className="px-5 py-3 font-semibold">Apoderados</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((e) => (
                <tr key={e.id} className="border-b border-borde/70 last:border-0">
                  <td className="px-5 py-3 align-top font-semibold">
                    {e.apellidos}, {e.nombres}
                  </td>
                  <td className="px-5 py-3">
                    {e.apoderados.length === 0 ? (
                      <span className="text-texto-suave">Sin apoderado registrado</span>
                    ) : (
                      <ul className="space-y-1">
                        {e.apoderados.map((a) => (
                          <li key={a.nombre}>
                            <span className="font-medium">{a.nombre}</span>
                            <span className="text-texto-suave">
                              {' '}
                              ({a.parentesco}){a.telefono && `, ${a.telefono}`}
                              {!a.activo && ', cuenta desactivada'}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
