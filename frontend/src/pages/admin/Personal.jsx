import { useState } from 'react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import Credenciales from '../../components/Credenciales.jsx';
import {
  Boton,
  Cabecera,
  CajaError,
  Campo,
  Cargando,
  Confirmar,
  ErrorFormulario,
  Modal,
  Selector,
  erroresPorCampo,
  useApi,
  useAviso,
} from '../../components/ui.jsx';

const ROL = { DIRECTOR: 'Dirección', SUBDIRECTOR: 'Subdirección', DOCENTE: 'Docente' };
const NIVEL = { PRIMARIA: 'primaria', SECUNDARIA: 'secundaria' };

function FormPersona({ persona, alGuardar, alCerrar }) {
  const [v, setV] = useState({
    nombre: persona?.nombre ?? '',
    email: persona?.email ?? '',
    rol: persona?.rol ?? 'DOCENTE',
    nivel: persona?.nivel ?? 'PRIMARIA',
  });
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const avisar = useAviso();

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setErrores({});
    setError(null);
    try {
      if (persona) {
        await api(`/admin/personal/${persona.id}`, { method: 'PUT', body: { ...v, activo: persona.activo } });
        avisar('Datos actualizados');
        alGuardar(null);
      } else {
        const r = await api('/admin/personal', { method: 'POST', body: v });
        avisar(`Cuenta de ${r.nombre} creada`);
        alGuardar([{ nombre: r.nombre, email: r.email, password: r.password }]);
      }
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
      <Campo id="nombre" etiqueta="Nombre completo" value={v.nombre} error={errores.nombre} autoComplete="off" onChange={(e) => setV((p) => ({ ...p, nombre: e.target.value }))} />
      <Campo id="email" etiqueta="Correo" type="email" value={v.email} error={errores.email} autoComplete="off" onChange={(e) => setV((p) => ({ ...p, email: e.target.value }))} />
      <Selector id="rol" etiqueta="Rol" value={v.rol} onChange={(e) => setV((p) => ({ ...p, rol: e.target.value }))}
        ayuda="Para que un docente sea tutor, asígnale un aula en Aulas y profesores.">
        <option value="DOCENTE">Docente</option>
        <option value="SUBDIRECTOR">Subdirección (ve un solo nivel)</option>
        <option value="DIRECTOR">Dirección (acceso a todo el colegio)</option>
      </Selector>
      {v.rol === 'SUBDIRECTOR' && (
        <Selector id="nivel" etiqueta="Nivel que verá" value={v.nivel} error={errores.nivel} onChange={(e) => setV((p) => ({ ...p, nivel: e.target.value }))}
          ayuda="Verá el panel, las aulas, el avance de notas y las correcciones de ese nivel. No cambia la configuración del colegio.">
          <option value="PRIMARIA">Primaria</option>
          <option value="SECUNDARIA">Secundaria</option>
        </Selector>
      )}
      {!persona && <p className="text-sm text-texto-suave">Se creará con una contraseña temporal que verás al guardar.</p>}
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Boton type="button" onClick={alCerrar}>
          Cancelar
        </Boton>
        <Boton type="submit" variante="primario" cargando={guardando}>
          {persona ? 'Guardar cambios' : 'Crear cuenta'}
        </Boton>
      </div>
    </form>
  );
}

export default function Personal() {
  const { usuario } = useAuth();
  const { datos, error, cargando, recargar } = useApi('/admin/personal');
  const [busqueda, setBusqueda] = useState('');
  const [formulario, setFormulario] = useState(null);
  const [credenciales, setCredenciales] = useState(null);
  const [confirmar, setConfirmar] = useState(null); // { tipo: 'clave' | 'activo', persona }
  const [ocupado, setOcupado] = useState(false);
  const avisar = useAviso();

  if (cargando && !datos) return <Cargando texto="Cargando personal" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const q = busqueda.trim().toLowerCase();
  const lista = q ? datos.filter((p) => `${p.nombre} ${p.email}`.toLowerCase().includes(q)) : datos;

  const ejecutar = async () => {
    const { tipo, persona } = confirmar;
    setOcupado(true);
    try {
      if (tipo === 'clave') {
        const r = await api(`/admin/personal/${persona.id}/restablecer`, { method: 'POST' });
        setCredenciales([{ nombre: persona.nombre, email: r.email, password: r.password }]);
      } else {
        await api(`/admin/personal/${persona.id}`, {
          method: 'PUT',
          body: { nombre: persona.nombre, email: persona.email, rol: persona.rol, nivel: persona.nivel, activo: !persona.activo },
        });
        avisar(persona.activo ? `${persona.nombre} ya no puede entrar` : `${persona.nombre} puede volver a entrar`);
        recargar();
      }
      setConfirmar(null);
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="space-y-6">
      <Cabecera titulo="Personal" descripcion="Las cuentas de la dirección, la subdirección y los docentes. Un docente puede ser tutor de un aula y dictar cursos.">
        <Boton variante="primario" onClick={() => setFormulario({ persona: null })}>
          Nueva cuenta
        </Boton>
      </Cabecera>

      <div className="sm:w-80">
        <Campo id="buscar" etiqueta="Buscar" type="search" placeholder="Nombre o correo" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      </div>

      <div className="tarjeta overflow-hidden">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-texto-suave">
            <tr className="border-b border-borde">
              <th scope="col" className="px-4 py-3.5 font-semibold">Persona</th>
              <th scope="col" className="hidden px-4 py-3.5 font-semibold md:table-cell">A cargo este año</th>
              <th scope="col" className="px-3 py-3.5 text-right font-semibold">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {lista.map((p) => (
              <tr key={p.id} className={`border-b border-borde/70 ${p.activo ? '' : 'text-texto-suave'}`}>
                <td className="px-4 py-3">
                  <span className="font-semibold">{p.nombre}</span>
                  <span className="block break-all text-xs text-texto-suave">{p.email}</span>
                  <span className="mt-1 flex flex-wrap gap-1.5">
                    <span className="rounded-full bg-superficie-2 px-2 py-0.5 text-xs font-semibold">
                      {ROL[p.rol]}
                      {p.rol === 'SUBDIRECTOR' && ` de ${NIVEL[p.nivel]}`}
                    </span>
                    {!p.activo && <span className="rounded-full bg-peligro-suave px-2 py-0.5 text-xs font-semibold text-peligro">Desactivada</span>}
                  </span>
                </td>
                <td className="hidden px-4 py-3 text-texto-suave md:table-cell">
                  {p.tutorDe && <span className="block">Tutoría de {p.tutorDe}</span>}
                  {p.cursos > 0 && <span className="block">{p.cursos} {p.cursos === 1 ? 'curso' : 'cursos'}</span>}
                  {!p.tutorDe && !p.cursos && p.rol === 'DOCENTE' && 'Nada asignado'}
                </td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap justify-end gap-1">
                    <Boton variante="fantasma" onClick={() => setFormulario({ persona: p })}>
                      Editar
                    </Boton>
                    <Boton variante="fantasma" onClick={() => setConfirmar({ tipo: 'clave', persona: p })}>
                      Nueva contraseña
                    </Boton>
                    {p.id !== usuario.id && (
                      <Boton variante="fantasma" className={p.activo ? '!text-peligro' : ''} onClick={() => setConfirmar({ tipo: 'activo', persona: p })}>
                        {p.activo ? 'Desactivar' : 'Activar'}
                      </Boton>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {lista.length === 0 && (
              <tr>
                <td colSpan={3} className="px-3 py-6 text-center text-texto-suave">
                  Nadie coincide con la búsqueda.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal abierto={!!formulario} alCerrar={() => setFormulario(null)} titulo={formulario?.persona ? 'Editar cuenta' : 'Nueva cuenta'}>
        {formulario && (
          <FormPersona
            persona={formulario.persona}
            alCerrar={() => setFormulario(null)}
            alGuardar={(cuentas) => {
              setFormulario(null);
              if (cuentas) setCredenciales(cuentas);
              recargar();
            }}
          />
        )}
      </Modal>

      <Modal abierto={!!credenciales} alCerrar={() => setCredenciales(null)} titulo="Acceso al sistema" ancho="max-w-2xl">
        {credenciales && <Credenciales cuentas={credenciales} nombreArchivo="acceso-personal.csv" alCerrar={() => setCredenciales(null)} />}
      </Modal>

      <Confirmar
        abierto={!!confirmar}
        titulo={confirmar?.tipo === 'clave' ? 'Nueva contraseña' : confirmar?.persona.activo ? 'Desactivar cuenta' : 'Activar cuenta'}
        mensaje={
          !confirmar
            ? ''
            : confirmar.tipo === 'clave'
              ? `Se creará una contraseña temporal para ${confirmar.persona.nombre}. La anterior dejará de funcionar.`
              : confirmar.persona.activo
                ? `${confirmar.persona.nombre} ya no podrá entrar al sistema. Sus notas y registros se conservan.`
                : `${confirmar.persona.nombre} podrá volver a entrar con su contraseña.`
        }
        textoConfirmar={confirmar?.tipo === 'clave' ? 'Crear contraseña' : confirmar?.persona.activo ? 'Desactivar' : 'Activar'}
        variante={confirmar?.tipo === 'activo' && confirmar.persona.activo ? 'peligro' : 'primario'}
        cargando={ocupado}
        alConfirmar={ejecutar}
        alCerrar={() => setConfirmar(null)}
      />
    </div>
  );
}
