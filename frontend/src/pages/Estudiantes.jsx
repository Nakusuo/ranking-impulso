import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { api } from '../api.js';
import { Boton, CajaError, Campo, Cargando, Confirmar, Modal, useApi, useAviso } from '../components/ui.jsx';

function FormEstudiante({ estudiante, aulaId, alGuardar, alCerrar }) {
  const [v, setV] = useState({
    nombres: estudiante?.nombres ?? '',
    apellidos: estudiante?.apellidos ?? '',
    codigo: estudiante?.codigo ?? '',
  });
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const avisar = useAviso();

  const guardar = async (e) => {
    e.preventDefault();
    const errs = {};
    if (v.nombres.trim().length < 2) errs.nombres = 'Mínimo 2 letras';
    if (v.apellidos.trim().length < 2) errs.apellidos = 'Mínimo 2 letras';
    if (v.codigo.trim().length < 3) errs.codigo = 'Mínimo 3 caracteres';
    setErrores(errs);
    setErrorGeneral(null);
    if (Object.keys(errs).length) {
      document.getElementById(['nombres', 'apellidos', 'codigo'].find((c) => errs[c]))?.focus();
      return;
    }

    setGuardando(true);
    try {
      const body = { ...v, aulaId };
      if (estudiante) await api(`/estudiantes/${estudiante.id}`, { method: 'PUT', body });
      else await api('/estudiantes', { method: 'POST', body });
      avisar(estudiante ? 'Datos del estudiante actualizados' : `${v.nombres.trim()} fue agregado al aula`);
      alGuardar();
    } catch (err) {
      // Errores de validación del servidor, campo por campo
      if (err.detalles?.length) {
        setErrores(Object.fromEntries(err.detalles.map((d) => [d.campo, d.mensaje])));
      }
      setErrorGeneral(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const campo = (clave, etiqueta, extra = {}) => (
    <Campo
      id={clave}
      etiqueta={etiqueta}
      value={v[clave]}
      error={errores[clave]}
      onChange={(e) => setV((p) => ({ ...p, [clave]: e.target.value }))}
      {...extra}
    />
  );

  return (
    <form onSubmit={guardar} noValidate className="space-y-4">
      {errorGeneral && (
        <p role="alert" className="rounded-lg bg-peligro-suave px-3 py-2 text-sm text-peligro">
          {errorGeneral}
        </p>
      )}
      {campo('nombres', 'Nombres', { autoComplete: 'off' })}
      {campo('apellidos', 'Apellidos', { autoComplete: 'off' })}
      {campo('codigo', 'Código del estudiante', { autoComplete: 'off', ayuda: 'Único en el colegio, por ejemplo E2026027' })}
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Boton type="button" onClick={alCerrar}>
          Cancelar
        </Boton>
        <Boton type="submit" variante="primario" cargando={guardando}>
          {estudiante ? 'Guardar cambios' : 'Agregar estudiante'}
        </Boton>
      </div>
    </form>
  );
}

export default function Estudiantes() {
  const { aula } = useOutletContext();
  const { datos, error, cargando, recargar } = useApi(`/aulas/${aula.id}/estudiantes`);
  const [busqueda, setBusqueda] = useState('');
  const [formulario, setFormulario] = useState(null); // { estudiante } o { estudiante: null } para nuevo
  const [aBorrar, setABorrar] = useState(null);
  const [borrando, setBorrando] = useState(false);
  const avisar = useAviso();

  if (cargando && !datos) return <Cargando texto="Cargando estudiantes" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const q = busqueda.trim().toLowerCase();
  const filtrados = q
    ? datos.filter((e) => `${e.nombres} ${e.apellidos} ${e.codigo}`.toLowerCase().includes(q))
    : datos;

  const borrar = async () => {
    setBorrando(true);
    try {
      await api(`/estudiantes/${aBorrar.id}`, { method: 'DELETE' });
      avisar(`${aBorrar.nombres} fue retirado del aula`);
      setABorrar(null);
      recargar();
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setBorrando(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="sm:w-80">
          <Campo
            id="buscar"
            etiqueta="Buscar"
            type="search"
            placeholder="Nombre, apellido o código"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
        <Boton variante="primario" onClick={() => setFormulario({ estudiante: null })}>
          Agregar estudiante
        </Boton>
      </div>

      <div className="tarjeta overflow-hidden">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-texto-suave">
            <tr className="border-b border-borde">
              <th scope="col" className="hidden px-4 py-3.5 font-semibold sm:table-cell">Código</th>
              <th scope="col" className="px-4 py-3.5 font-semibold">Estudiante</th>
              <th scope="col" className="px-3 py-3.5 font-semibold text-right">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {filtrados.map((e) => (
              <tr key={e.id} className="border-b border-borde/70 hover:bg-superficie-2/60">
                <td className="hidden px-4 py-3 tabular-nums text-texto-suave sm:table-cell">{e.codigo}</td>
                <td className="px-4 py-3">
                  <span className="font-semibold">
                    {e.apellidos}, {e.nombres}
                  </span>
                  <span className="block text-xs text-texto-suave sm:hidden">{e.codigo}</span>
                </td>
                <td className="px-3 py-2">
                  <div className="flex justify-end gap-1">
                    <Boton variante="fantasma" onClick={() => setFormulario({ estudiante: e })}>
                      Editar
                    </Boton>
                    <Boton variante="fantasma" className="!text-peligro" onClick={() => setABorrar(e)}>
                      Eliminar
                    </Boton>
                  </div>
                </td>
              </tr>
            ))}
            {filtrados.length === 0 && (
              <tr>
                <td colSpan={3} className="px-3 py-6 text-center text-texto-suave">
                  {q ? 'Ningún estudiante coincide con la búsqueda.' : 'El aula aún no tiene estudiantes.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-texto-suave">{datos.length} estudiantes en el aula {aula.nombre}.</p>

      <Modal
        abierto={!!formulario}
        alCerrar={() => setFormulario(null)}
        titulo={formulario?.estudiante ? 'Editar estudiante' : 'Agregar estudiante'}
      >
        {formulario && (
          <FormEstudiante
            estudiante={formulario.estudiante}
            aulaId={aula.id}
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
        titulo="Eliminar estudiante"
        mensaje={aBorrar ? `Se eliminará a ${aBorrar.nombres} ${aBorrar.apellidos} y todos sus registros mensuales. Esta acción no se puede deshacer.` : ''}
        textoConfirmar="Eliminar estudiante"
        cargando={borrando}
        alConfirmar={borrar}
        alCerrar={() => setABorrar(null)}
      />
    </div>
  );
}
