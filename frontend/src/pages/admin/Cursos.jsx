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
        titulo="Cursos"
        descripcion="Los cursos que se dictan en cada nivel. Los priorizados pesan doble en el promedio del mes y en el ranking."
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
