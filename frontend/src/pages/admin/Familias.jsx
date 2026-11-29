import { useEffect, useRef, useState } from 'react';
import { api } from '../../api.js';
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
  erroresPorCampo,
  nombreNivel,
  useApi,
  useAviso,
} from '../../components/ui.jsx';
import { descargarCsv, filasAApoderados, leerFilas, problemasDeApoderado } from '../../components/archivos.js';
import { IconoCerrar, IconoSubir } from '../../components/Iconos.jsx';

const PARENTESCOS = ['Madre', 'Padre', 'Abuela', 'Abuelo', 'Tía', 'Tío', 'Hermana', 'Hermano', 'Apoderado'];
const acceso = (x) => ({ nombre: x.nombre, email: x.dni ? `DNI ${x.dni}${x.email ? ` o ${x.email}` : ''}` : x.email, password: x.password });

/** Busca un estudiante del año activo por nombre, código o DNI. */
function BuscarEstudiante({ alElegir, id = 'buscarEstudiante' }) {
  const [q, setQ] = useState('');
  const [resultados, setResultados] = useState([]);
  const temporizador = useRef(null);
  useEffect(() => {
    clearTimeout(temporizador.current);
    if (q.trim().length < 2) {
      setResultados([]);
      return;
    }
    temporizador.current = setTimeout(() => {
      api(`/admin/estudiantes?q=${encodeURIComponent(q.trim())}`).then(setResultados).catch(() => setResultados([]));
    }, 250);
    return () => clearTimeout(temporizador.current);
  }, [q]);
  return (
    <div>
      <Campo id={id} etiqueta="Buscar al estudiante" type="search" placeholder="Nombre, código o DNI del estudiante" value={q} onChange={(e) => setQ(e.target.value)} />
      {resultados.length > 0 && (
        <ul className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-borde">
          {resultados.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => {
                  alElegir(e);
                  setQ('');
                }}
                className="w-full px-3 py-2 text-left text-sm hover:bg-superficie-2"
              >
                <span className="font-semibold">
                  {e.apellidos}, {e.nombres}
                </span>
                <span className="block text-xs text-texto-suave">
                  {e.codigo}, aula {e.aula} {nombreNivel(e.nivel).toLowerCase()}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SelectorParentesco({ id, value, onChange }) {
  return (
    <select id={id} aria-label="Parentesco" value={value} onChange={onChange} className="min-h-10 rounded-lg border border-borde bg-superficie px-2 text-sm">
      {PARENTESCOS.map((p) => (
        <option key={p}>{p}</option>
      ))}
    </select>
  );
}

function FormApoderado({ apoderado, alGuardar, alCerrar }) {
  const [v, setV] = useState({ nombre: apoderado?.nombre ?? '', dni: apoderado?.dni ?? '', email: apoderado?.email ?? '', telefono: apoderado?.telefono ?? '' });
  const [hijos, setHijos] = useState([]);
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
      if (apoderado) {
        await api(`/admin/apoderados/${apoderado.id}`, { method: 'PUT', body: { ...v, activo: apoderado.activo } });
        avisar('Datos del apoderado actualizados');
        alGuardar(null);
      } else {
        if (!hijos.length) throw new Error('Busca y agrega al menos un hijo');
        const r = await api('/admin/apoderados', {
          method: 'POST',
          body: { ...v, hijos: hijos.map((h) => ({ estudianteId: h.id, parentesco: h.parentesco })) },
        });
        avisar(`Cuenta de ${r.nombre} creada`);
        alGuardar([acceso(r)]);
      }
    } catch (err) {
      setErrores(erroresPorCampo(err));
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const campo = (clave, etiqueta, extra = {}) => (
    <Campo id={clave} etiqueta={etiqueta} value={v[clave]} error={errores[clave]} onChange={(e) => setV((p) => ({ ...p, [clave]: e.target.value }))} {...extra} />
  );

  return (
    <form onSubmit={guardar} noValidate className="space-y-4">
      <ErrorFormulario mensaje={error} />
      {campo('nombre', 'Nombre completo', { autoComplete: 'off' })}
      <div className="grid gap-4 sm:grid-cols-2">
        {campo('dni', 'DNI', { inputMode: 'numeric', ayuda: 'Con su DNI entra al portal' })}
        {campo('telefono', 'Celular (opcional)', { inputMode: 'tel' })}
      </div>
      {campo('email', 'Correo (opcional)', { type: 'email', autoComplete: 'off' })}

      {!apoderado && (
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">Hijos</legend>
          {hijos.map((h, i) => (
            <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-superficie-2 px-3 py-2 text-sm">
              <span className="font-semibold">
                {h.apellidos}, {h.nombres} <span className="font-normal text-texto-suave">({h.aula})</span>
              </span>
              <span className="flex items-center gap-1">
                <SelectorParentesco
                  id={`parentesco-${h.id}`}
                  value={h.parentesco}
                  onChange={(e) => setHijos((p) => p.map((x, j) => (j === i ? { ...x, parentesco: e.target.value } : x)))}
                />
                <Boton type="button" variante="fantasma" onClick={() => setHijos((p) => p.filter((_, j) => j !== i))}>
                  Quitar
                </Boton>
              </span>
            </div>
          ))}
          <BuscarEstudiante alElegir={(e) => setHijos((p) => (p.some((x) => x.id === e.id) ? p : [...p, { ...e, parentesco: 'Madre' }]))} />
        </fieldset>
      )}

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Boton type="button" onClick={alCerrar}>
          Cancelar
        </Boton>
        <Boton type="submit" variante="primario" cargando={guardando}>
          {apoderado ? 'Guardar cambios' : 'Crear cuenta'}
        </Boton>
      </div>
    </form>
  );
}

function Importar({ alImportar }) {
  const input = useRef(null);
  const [filas, setFilas] = useState(null);
  const [errorArchivo, setErrorArchivo] = useState(null);
  const [erroresApi, setErroresApi] = useState({});
  const [errorGeneral, setErrorGeneral] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const avisar = useAviso();

  const elegir = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    setErrorArchivo(null);
    setErroresApi({});
    setErrorGeneral(null);
    try {
      const r = filasAApoderados(await leerFilas(archivo));
      if (r.faltan.length) setErrorArchivo(`No se encontraron las columnas: ${r.faltan.join(', ')}. Usa la plantilla.`);
      else if (!r.filas.length) setErrorArchivo('El archivo no tiene filas.');
      else setFilas(r.filas);
    } catch (err) {
      setErrorArchivo(err.message || 'No se pudo leer el archivo.');
    }
  };

  const problemas = filas ? filas.map(problemasDeApoderado) : [];
  const conProblemas = problemas.filter((p) => p.length).length;

  const importar = async () => {
    setEnviando(true);
    setErroresApi({});
    setErrorGeneral(null);
    try {
      const r = await api('/admin/apoderados/importar', { method: 'POST', body: { filas } });
      avisar(`${r.nuevos.length} apoderados nuevos y ${r.vinculados} vínculos con sus hijos`);
      alImportar(r.nuevos.map(acceso));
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
          Sube un Excel (.xlsx) o CSV con una fila por cada hijo: <strong className="text-texto">código del estudiante, DNI del apoderado, nombre del apoderado</strong> y, si
          los tienes, parentesco, correo y celular. Si un apoderado tiene dos hijos, va en dos filas con el mismo DNI.
        </p>
        <ErrorFormulario mensaje={errorArchivo} />
        <input ref={input} type="file" accept=".xlsx,.csv" className="sr-only" onChange={elegir} aria-label="Archivo de apoderados" />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          <Boton
            variante="fantasma"
            onClick={() =>
              descargarCsv('plantilla-apoderados.csv', [
                ['Código del estudiante', 'DNI del apoderado', 'Nombre del apoderado', 'Parentesco', 'Correo', 'Celular'],
                ['E2027001', '41234567', 'Rosa Quispe Mamani', 'Madre', '', '987654321'],
              ])
            }
          >
            Descargar plantilla
          </Boton>
          <Boton variante="primario" onClick={() => input.current?.click()}>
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
        <strong>{filas.length}</strong> filas.{' '}
        {conProblemas > 0 ? (
          <span className="text-peligro">Corrige en el archivo las {conProblemas} filas marcadas y vuelve a subirlo.</span>
        ) : (
          <span className="text-texto-suave">Los apoderados que ya existen (por DNI) solo se vinculan; los nuevos reciben una contraseña temporal.</span>
        )}
      </p>
      <ErrorFormulario mensaje={errorGeneral} />
      <div className="max-h-80 overflow-y-auto rounded-xl border border-borde">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-superficie text-left text-xs text-texto-suave">
            <tr className="border-b border-borde">
              <th scope="col" className="px-3 py-2 font-semibold">Fila</th>
              <th scope="col" className="px-3 py-2 font-semibold">Estudiante</th>
              <th scope="col" className="px-3 py-2 font-semibold">Apoderado</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f, i) => {
              const mensajes = [...(problemas[i].length ? [`Falta o está mal: ${problemas[i].join(', ')}`] : []), ...(erroresApi[i + 1] ?? [])];
              return (
                <tr key={i} className={`border-b border-borde/70 last:border-0 ${mensajes.length ? 'bg-peligro-suave' : ''}`}>
                  <td className="px-3 py-2 tabular-nums text-texto-suave">{i + 1}</td>
                  <td className="px-3 py-2 tabular-nums">{f.codigoEstudiante}</td>
                  <td className="px-3 py-2">
                    <span className="font-medium">{f.nombre}</span>
                    <span className="text-texto-suave">
                      {' '}
                      DNI {f.dni}
                      {f.parentesco && `, ${f.parentesco}`}
                    </span>
                    {mensajes.map((m) => (
                      <span key={m} className="block text-xs text-peligro">
                        {m}
                      </span>
                    ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Boton onClick={() => setFilas(null)}>Elegir otro archivo</Boton>
        <Boton variante="primario" cargando={enviando} disabled={conProblemas > 0} onClick={importar}>
          Importar {filas.length} filas
        </Boton>
      </div>
    </div>
  );
}

export default function Familias() {
  const [q, setQ] = useState('');
  const [consulta, setConsulta] = useState('');
  const { datos, error, cargando, recargar } = useApi(`/admin/apoderados${consulta ? `?q=${encodeURIComponent(consulta)}` : ''}`);
  const [formulario, setFormulario] = useState(null);
  const [importando, setImportando] = useState(false);
  const [vincular, setVincular] = useState(null); // apoderado
  const [parentesco, setParentesco] = useState('Madre');
  const [credenciales, setCredenciales] = useState(null);
  const [quitar, setQuitar] = useState(null); // { apoderado, hijo }
  const [ocupado, setOcupado] = useState(false);
  const avisar = useAviso();

  useEffect(() => {
    const t = setTimeout(() => setConsulta(q.trim().length >= 2 ? q.trim() : ''), 300);
    return () => clearTimeout(t);
  }, [q]);

  const ejecutar = async (fn, mensaje) => {
    setOcupado(true);
    try {
      const r = await fn();
      if (mensaje) avisar(mensaje);
      recargar();
      return r;
    } catch (err) {
      avisar(err.message, 'error');
      return null;
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="space-y-6">
      <Cabecera titulo="Familias" descripcion="Los apoderados entran al portal con su DNI y ven solo a sus hijos: notas, asistencia, libreta y mensajes del tutor.">
        <Boton onClick={() => setImportando(true)}>
          <IconoSubir />
          Importar desde Excel
        </Boton>
        <Boton variante="primario" onClick={() => setFormulario({ apoderado: null })}>
          Nuevo apoderado
        </Boton>
      </Cabecera>

      <div className="sm:w-96">
        <Campo id="buscar" etiqueta="Buscar" type="search" placeholder="Apoderado, DNI, o nombre o código del hijo" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {cargando && !datos ? (
        <Cargando texto="Buscando" />
      ) : error ? (
        <CajaError error={error} alReintentar={recargar} />
      ) : datos.resumen ? (
        <p className="tarjeta px-6 py-6 text-sm">
          Hay <strong>{datos.resumen.apoderados}</strong> apoderados registrados.{' '}
          {datos.resumen.estudiantesSinApoderado
            ? `${datos.resumen.estudiantesSinApoderado} estudiantes de este año todavía no tienen apoderado.`
            : 'Todos los estudiantes de este año tienen apoderado.'}{' '}
          Escribe al menos dos letras para buscar.
        </p>
      ) : datos.apoderados.length === 0 ? (
        <p className="tarjeta px-6 py-6 text-sm text-texto-suave">Nadie coincide con la búsqueda.</p>
      ) : (
        <ul className="space-y-3">
          {datos.apoderados.map((a) => (
            <li key={a.id} className={`tarjeta p-5 ${a.activo ? '' : 'text-texto-suave'}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold">
                    {a.nombre}
                    {!a.activo && <span className="ml-2 text-xs font-semibold text-peligro">Cuenta desactivada</span>}
                  </p>
                  <p className="text-sm text-texto-suave">
                    DNI {a.dni ?? 'sin registrar'}
                    {a.telefono && `, celular ${a.telefono}`}
                    {a.email && `, ${a.email}`}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  <Boton variante="fantasma" onClick={() => setFormulario({ apoderado: a })}>
                    Editar
                  </Boton>
                  <Boton variante="fantasma" onClick={() => setVincular(a)}>
                    Vincular hijo
                  </Boton>
                  <Boton
                    variante="fantasma"
                    disabled={ocupado}
                    onClick={async () => {
                      const r = await ejecutar(() => api(`/admin/apoderados/${a.id}/restablecer`, { method: 'POST' }));
                      if (r) setCredenciales([acceso(r)]);
                    }}
                  >
                    Nueva contraseña
                  </Boton>
                </div>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2">
                {a.hijos.map((h) => (
                  <li key={h.estudianteId} className="flex items-center gap-2 rounded-full bg-superficie-2 py-1 pl-3 pr-1 text-sm">
                    <span>
                      <span className="font-semibold">{h.nombre}</span>
                      <span className="text-texto-suave">
                        {' '}
                        ({h.parentesco}, {h.aula ?? 'sin aula'})
                      </span>
                    </span>
                    <button
                      type="button"
                      aria-label={`Quitar el vínculo con ${h.nombre}`}
                      onClick={() => setQuitar({ apoderado: a, hijo: h })}
                      className="grid size-8 place-items-center rounded-full text-texto-suave hover:bg-superficie hover:text-peligro"
                    >
                      <IconoCerrar className="size-4" />
                    </button>
                  </li>
                ))}
                {a.hijos.length === 0 && <li className="text-sm text-texto-suave">Sin hijos vinculados</li>}
              </ul>
            </li>
          ))}
        </ul>
      )}

      <Modal abierto={!!formulario} alCerrar={() => setFormulario(null)} titulo={formulario?.apoderado ? 'Editar apoderado' : 'Nuevo apoderado'}>
        {formulario && (
          <FormApoderado
            apoderado={formulario.apoderado}
            alCerrar={() => setFormulario(null)}
            alGuardar={(cuentas) => {
              setFormulario(null);
              if (cuentas) setCredenciales(cuentas);
              recargar();
            }}
          />
        )}
      </Modal>

      <Modal abierto={!!vincular} alCerrar={() => setVincular(null)} titulo={vincular ? `Vincular un hijo a ${vincular.nombre}` : ''}>
        {vincular && (
          <div className="space-y-4">
            <label className="flex items-center gap-3 text-sm">
              <span className="font-medium">Parentesco</span>
              <SelectorParentesco id="parentescoVincular" value={parentesco} onChange={(e) => setParentesco(e.target.value)} />
            </label>
            <BuscarEstudiante
              id="buscarVincular"
              alElegir={async (e) => {
                const r = await ejecutar(
                  () => api(`/admin/apoderados/${vincular.id}/vinculos`, { method: 'POST', body: { estudianteId: e.id, parentesco } }),
                  `${e.nombres} vinculado a ${vincular.nombre}`,
                );
                if (r) setVincular(null);
              }}
            />
          </div>
        )}
      </Modal>

      <Modal abierto={importando} alCerrar={() => setImportando(false)} titulo="Importar apoderados" ancho="max-w-2xl">
        {importando && (
          <Importar
            alImportar={(cuentas) => {
              setImportando(false);
              if (cuentas.length) setCredenciales(cuentas);
              recargar();
            }}
          />
        )}
      </Modal>

      <Modal abierto={!!credenciales} alCerrar={() => setCredenciales(null)} titulo="Accesos al portal de familias" ancho="max-w-2xl">
        {credenciales && <Credenciales cuentas={credenciales} nombreArchivo="accesos-familias.csv" alCerrar={() => setCredenciales(null)} />}
      </Modal>

      <Confirmar
        abierto={!!quitar}
        titulo="Quitar vínculo"
        mensaje={quitar ? `${quitar.apoderado.nombre} dejará de ver a ${quitar.hijo.nombre} en su portal.` : ''}
        textoConfirmar="Quitar vínculo"
        cargando={ocupado}
        alConfirmar={async () => {
          await ejecutar(() => api(`/admin/apoderados/${quitar.apoderado.id}/vinculos/${quitar.hijo.estudianteId}`, { method: 'DELETE' }), 'Vínculo quitado');
          setQuitar(null);
        }}
        alCerrar={() => setQuitar(null)}
      />
    </div>
  );
}
