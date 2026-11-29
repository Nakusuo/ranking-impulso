import { useRef, useState } from 'react';
import { useOutletContext } from 'react-router';
import { api } from '../api.js';
import { Boton, CajaError, Campo, Cargando, Confirmar, Modal, useApi, useAviso } from '../components/ui.jsx';
import { descargarCsv, leerArchivoEstudiantes, problemasDeFila } from '../components/archivos.js';
import Credenciales from '../components/Credenciales.jsx';
import { IconoSubir } from '../components/Iconos.jsx';

const nombreCompleto = (e) => `${e.nombres} ${e.apellidos}`;

function FormEstudiante({ estudiante, aulaId, alGuardar, alCerrar }) {
  const [v, setV] = useState({
    nombres: estudiante?.nombres ?? '',
    apellidos: estudiante?.apellidos ?? '',
    codigo: estudiante?.codigo ?? '',
    dni: estudiante?.dni ?? '',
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
    if (v.dni.trim() && !/^[0-9A-Za-z]{8,12}$/.test(v.dni.trim())) errs.dni = 'DNI de 8 dígitos';
    setErrores(errs);
    setErrorGeneral(null);
    if (Object.keys(errs).length) {
      document.getElementById(['nombres', 'apellidos', 'codigo', 'dni'].find((c) => errs[c]))?.focus();
      return;
    }

    setGuardando(true);
    try {
      const body = { ...v, aulaId };
      if (estudiante) {
        await api(`/estudiantes/${estudiante.id}`, { method: 'PUT', body });
        avisar('Datos del estudiante actualizados');
        alGuardar(null);
      } else {
        const creado = await api('/estudiantes', { method: 'POST', body });
        avisar(`${v.nombres.trim()} fue agregado al aula`);
        alGuardar([{ nombre: nombreCompleto(creado), email: creado.email, password: creado.password }]);
      }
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
      <div className="grid gap-4 sm:grid-cols-2">
        {campo('codigo', 'Código del estudiante', { autoComplete: 'off', ayuda: 'Único en el colegio, por ejemplo el del SIAGIE' })}
        {campo('dni', 'DNI (opcional)', { autoComplete: 'off', inputMode: 'numeric' })}
      </div>
      {!estudiante && (
        <p className="text-sm text-texto-suave">Se creará su cuenta para el portal con una contraseña temporal.</p>
      )}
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

/** Importar una lista de estudiantes desde Excel o CSV: elegir archivo, revisar y confirmar. */
function Importar({ aula, alImportar }) {
  const input = useRef(null);
  const [filas, setFilas] = useState(null);
  const [errorArchivo, setErrorArchivo] = useState(null);
  const [erroresApi, setErroresApi] = useState({});
  const [errorGeneral, setErrorGeneral] = useState(null);
  const [leyendo, setLeyendo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const avisar = useAviso();

  const elegir = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    setErrorArchivo(null);
    setErroresApi({});
    setErrorGeneral(null);
    setLeyendo(true);
    try {
      const { estudiantes, faltan } = await leerArchivoEstudiantes(archivo);
      if (faltan.length) setErrorArchivo(`No se encontraron las columnas: ${faltan.join(', ')}. Usa la plantilla.`);
      else if (!estudiantes.length) setErrorArchivo('El archivo no tiene estudiantes.');
      else setFilas(estudiantes);
    } catch (err) {
      setErrorArchivo(err.message || 'No se pudo leer el archivo.');
    } finally {
      setLeyendo(false);
    }
  };

  const plantilla = () =>
    descargarCsv('plantilla-estudiantes.csv', [
      ['Código', 'Apellidos', 'Nombres', 'DNI'],
      ['E2027001', 'Quispe Rojas', 'Valeria', '71234567'],
    ]);

  const problemas = filas ? filas.map(problemasDeFila) : [];
  const conProblemas = problemas.filter((p) => p.length).length;

  const importar = async () => {
    setEnviando(true);
    setErroresApi({});
    setErrorGeneral(null);
    try {
      const r = await api('/estudiantes/importar', { method: 'POST', body: { aulaId: aula.id, estudiantes: filas } });
      avisar(`${r.creados} estudiantes importados a ${aula.nombre}`);
      alImportar(r.estudiantes.map((c) => ({ nombre: nombreCompleto(c), email: c.email, password: c.password })));
    } catch (err) {
      setErrorGeneral(err.message);
      if (Array.isArray(err.detalles)) {
        const porFila = {};
        for (const d of err.detalles) if (d.fila) (porFila[d.fila] ??= []).push(d.mensaje);
        setErroresApi(porFila);
      }
    } finally {
      setEnviando(false);
    }
  };

  if (!filas) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-texto-suave">
          Sube un Excel (.xlsx) o CSV con las columnas <strong className="text-texto">Código, Apellidos, Nombres</strong> y,
          si lo tienes, <strong className="text-texto">DNI</strong>. También sirve la nómina del SIAGIE (con apellido paterno
          y materno en columnas separadas).
        </p>
        {errorArchivo && (
          <p role="alert" className="rounded-lg bg-peligro-suave px-3 py-2 text-sm text-peligro">
            {errorArchivo}
          </p>
        )}
        <input ref={input} type="file" accept=".xlsx,.csv" className="sr-only" onChange={elegir} aria-label="Archivo de estudiantes" />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          <Boton variante="fantasma" onClick={plantilla}>
            Descargar plantilla
          </Boton>
          <Boton variante="primario" cargando={leyendo} onClick={() => input.current?.click()}>
            <IconoSubir />
            Elegir archivo
          </Boton>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm">
        <strong>{filas.length}</strong> estudiantes para el aula {aula.nombre}.{' '}
        {conProblemas > 0 ? (
          <span className="text-peligro">Corrige en el archivo las {conProblemas} filas marcadas y vuelve a subirlo.</span>
        ) : (
          <span className="text-texto-suave">Revisa que los datos estén bien antes de importar.</span>
        )}
      </p>
      {errorGeneral && (
        <p role="alert" className="rounded-lg bg-peligro-suave px-3 py-2 text-sm text-peligro">
          {errorGeneral}
        </p>
      )}
      <div className="max-h-80 overflow-y-auto rounded-xl border border-borde">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-superficie text-left text-xs text-texto-suave">
            <tr className="border-b border-borde">
              <th scope="col" className="px-3 py-2 font-semibold">Fila</th>
              <th scope="col" className="px-3 py-2 font-semibold">Código</th>
              <th scope="col" className="px-3 py-2 font-semibold">Estudiante</th>
              <th scope="col" className="hidden px-3 py-2 font-semibold sm:table-cell">DNI</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f, i) => {
              const mensajes = [...(problemas[i].length ? [`Falta o está mal: ${problemas[i].join(', ')}`] : []), ...(erroresApi[i + 1] ?? [])];
              return (
                <tr key={i} className={`border-b border-borde/70 last:border-0 ${mensajes.length ? 'bg-peligro-suave' : ''}`}>
                  <td className="px-3 py-2 tabular-nums text-texto-suave">{i + 1}</td>
                  <td className="px-3 py-2 tabular-nums">{f.codigo}</td>
                  <td className="px-3 py-2">
                    <span className="font-medium">
                      {f.apellidos}, {f.nombres}
                    </span>
                    {mensajes.map((m) => (
                      <span key={m} className="block text-xs text-peligro">
                        {m}
                      </span>
                    ))}
                  </td>
                  <td className="hidden px-3 py-2 tabular-nums sm:table-cell">{f.dni}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Boton onClick={() => setFilas(null)}>Elegir otro archivo</Boton>
        <Boton variante="primario" cargando={enviando} disabled={conProblemas > 0} onClick={importar}>
          Importar {filas.length} estudiantes
        </Boton>
      </div>
    </div>
  );
}

export default function Estudiantes() {
  const { aula, soloLectura } = useOutletContext();
  const { datos, error, cargando, recargar } = useApi(`/aulas/${aula.id}/estudiantes`);
  const [busqueda, setBusqueda] = useState('');
  const [formulario, setFormulario] = useState(null); // { estudiante } o { estudiante: null } para nuevo
  const [importando, setImportando] = useState(false);
  const [credenciales, setCredenciales] = useState(null);
  const [aBorrar, setABorrar] = useState(null);
  const [borrando, setBorrando] = useState(false);
  const [aRestablecer, setARestablecer] = useState(null);
  const [restableciendo, setRestableciendo] = useState(false);
  const avisar = useAviso();

  if (cargando && !datos) return <Cargando texto="Cargando estudiantes" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const q = busqueda.trim().toLowerCase();
  const filtrados = q
    ? datos.filter((e) => `${e.nombres} ${e.apellidos} ${e.codigo} ${e.dni ?? ''}`.toLowerCase().includes(q))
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

  const restablecer = async () => {
    setRestableciendo(true);
    try {
      const r = await api(`/estudiantes/${aRestablecer.id}/restablecer-acceso`, { method: 'POST' });
      setCredenciales([{ nombre: nombreCompleto(aRestablecer), email: r.email, password: r.password }]);
      setARestablecer(null);
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setRestableciendo(false);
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
            placeholder="Nombre, apellido, código o DNI"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
        {!soloLectura && (
          <div className="flex flex-wrap gap-2">
            <Boton onClick={() => setImportando(true)}>
              <IconoSubir />
              Importar desde Excel
            </Boton>
            <Boton variante="primario" onClick={() => setFormulario({ estudiante: null })}>
              Agregar estudiante
            </Boton>
          </div>
        )}
      </div>

      <div className="tarjeta overflow-hidden">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-texto-suave">
            <tr className="border-b border-borde">
              <th scope="col" className="hidden px-4 py-3.5 font-semibold sm:table-cell">Código</th>
              <th scope="col" className="px-4 py-3.5 font-semibold">Estudiante</th>
              <th scope="col" className="hidden px-4 py-3.5 font-semibold md:table-cell">Cuenta del portal</th>
              <th scope="col" className="px-3 py-3.5 text-right font-semibold">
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
                  <span className="block text-xs text-texto-suave">
                    <span className="sm:hidden">{e.codigo}</span>
                    {e.dni && (
                      <>
                        <span className="sm:hidden">, </span>DNI {e.dni}
                      </>
                    )}
                  </span>
                </td>
                <td className="hidden break-all px-4 py-3 text-texto-suave md:table-cell">{e.email ?? 'Sin cuenta'}</td>
                <td className="px-3 py-2">
                  {!soloLectura && (
                    <div className="flex flex-col items-end gap-1 sm:flex-row sm:justify-end">
                      <Boton variante="fantasma" onClick={() => setFormulario({ estudiante: e })}>
                        Editar
                      </Boton>
                      {e.email && (
                        <Boton variante="fantasma" onClick={() => setARestablecer(e)}>
                          Nueva contraseña
                        </Boton>
                      )}
                      <Boton variante="fantasma" className="!text-peligro" onClick={() => setABorrar(e)}>
                        Eliminar
                      </Boton>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {filtrados.length === 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-6 text-center text-texto-suave">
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
            alGuardar={(cuentas) => {
              setFormulario(null);
              if (cuentas) setCredenciales(cuentas);
              recargar();
            }}
          />
        )}
      </Modal>

      <Modal abierto={importando} alCerrar={() => setImportando(false)} titulo={`Importar estudiantes a ${aula.nombre}`} ancho="max-w-2xl">
        {importando && (
          <Importar
            aula={aula}
            alImportar={(cuentas) => {
              setImportando(false);
              setCredenciales(cuentas);
              recargar();
            }}
          />
        )}
      </Modal>

      <Modal abierto={!!credenciales} alCerrar={() => setCredenciales(null)} titulo="Accesos al portal" ancho="max-w-2xl">
        {credenciales && (
          <Credenciales
            cuentas={credenciales}
            nombreArchivo={`accesos-${aula.nombre.replace(/[^0-9A-Za-z]+/g, '')}.csv`}
            alCerrar={() => setCredenciales(null)}
          />
        )}
      </Modal>

      <Confirmar
        abierto={!!aRestablecer}
        titulo="Nueva contraseña"
        mensaje={aRestablecer ? `Se creará una contraseña temporal para ${nombreCompleto(aRestablecer)}. La anterior dejará de funcionar.` : ''}
        textoConfirmar="Crear contraseña"
        variante="primario"
        cargando={restableciendo}
        alConfirmar={restablecer}
        alCerrar={() => setARestablecer(null)}
      />

      <Confirmar
        abierto={!!aBorrar}
        titulo="Eliminar estudiante"
        mensaje={aBorrar ? `Se eliminará a ${nombreCompleto(aBorrar)} con sus notas, registros, beneficios y su cuenta. Esta acción no se puede deshacer.` : ''}
        textoConfirmar="Eliminar estudiante"
        cargando={borrando}
        alConfirmar={borrar}
        alCerrar={() => setABorrar(null)}
      />
    </div>
  );
}
