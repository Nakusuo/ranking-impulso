import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '../../api.js';
import { Boton, CajaError, Cabecera, Campo, Cargando, Selector, cursoCorto, fechaCorta, nombreNivel, useApi, useAviso } from '../../components/ui.jsx';

const ORIGEN = {
  REGISTRO: 'Registro',
  CORRECCION: 'Corrección aprobada',
  ELIMINACION: 'Evaluación borrada',
};

/** "2026-11-20T23:00:00Z" → "20 nov., 6:00 p. m." en hora de Lima */
const fechaHora = (iso) =>
  new Date(iso).toLocaleString('es-PE', { timeZone: 'America/Lima', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function Cambio({ anterior, nueva }) {
  return (
    <span className="whitespace-nowrap tabular-nums">
      <span className={anterior == null ? 'text-texto-suave' : ''}>{anterior ?? 'Sin nota'}</span>
      <span aria-hidden className="px-1.5 text-texto-suave">
        →
      </span>
      <span className="sr-only"> pasó a </span>
      <span className={nueva == null ? 'text-peligro' : 'font-semibold'}>{nueva ?? 'Quitada'}</span>
    </span>
  );
}

const FILTROS = ['aula', 'curso', 'usuario', 'origen', 'q'];

export default function Auditoria() {
  const [params, setParams] = useSearchParams();
  const [busqueda, setBusqueda] = useState(params.get('q') ?? '');
  const [extra, setExtra] = useState({ cambios: [], siguiente: undefined });
  const [cargandoMas, setCargandoMas] = useState(false);
  const avisar = useAviso();
  const opciones = useApi('/direccion/auditoria/opciones');

  const consulta = new URLSearchParams();
  for (const f of FILTROS) if (params.get(f)) consulta.set(f, params.get(f));
  const ruta = `/direccion/auditoria${consulta.size ? `?${consulta}` : ''}`;
  const { datos, error, cargando, recargar } = useApi(ruta);
  useEffect(() => setExtra({ cambios: [], siguiente: undefined }), [ruta]);

  const filtrar = (clave, valor) => {
    const p = new URLSearchParams(params);
    if (valor) p.set(clave, valor);
    else p.delete(clave);
    setParams(p, { replace: true });
  };

  const verMas = async () => {
    const desde = extra.siguiente ?? datos.siguiente;
    setCargandoMas(true);
    try {
      const sep = consulta.size ? '&' : '?';
      const r = await api(`${ruta}${sep}antes=${desde}`);
      setExtra((e) => ({ cambios: [...e.cambios, ...r.cambios], siguiente: r.siguiente }));
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setCargandoMas(false);
    }
  };

  const op = opciones.datos ?? { aulas: [], cursos: [], usuarios: [] };
  const cambios = datos ? [...datos.cambios, ...extra.cambios] : [];
  const siguiente = extra.siguiente !== undefined ? extra.siguiente : datos?.siguiente;
  const hayFiltros = consulta.size > 0;

  return (
    <div className="space-y-6">
      <Cabecera
        titulo="Auditoría de notas"
        descripcion="Cada nota que se pone, se cambia o se quita queda anotada con quién lo hizo y cuándo. Nadie puede borrar este historial."
      />

      <form
        className="tarjeta grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-5"
        onSubmit={(e) => {
          e.preventDefault();
          filtrar('q', busqueda.trim());
        }}
      >
        <Campo
          id="q"
          etiqueta="Estudiante"
          type="search"
          placeholder="Nombre o código"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          onBlur={() => busqueda.trim() !== (params.get('q') ?? '') && filtrar('q', busqueda.trim())}
          className="lg:col-span-1"
        />
        <Selector id="aula" etiqueta="Aula" value={params.get('aula') ?? ''} onChange={(e) => filtrar('aula', e.target.value)}>
          <option value="">Todas</option>
          {op.aulas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.nombre} {nombreNivel(a.nivel).toLowerCase()}
            </option>
          ))}
        </Selector>
        <Selector id="curso" etiqueta="Curso" value={params.get('curso') ?? ''} onChange={(e) => filtrar('curso', e.target.value)}>
          <option value="">Todos</option>
          {op.cursos.map((c) => (
            <option key={c.id} value={c.id}>
              {cursoCorto(c.nombre)}, {nombreNivel(c.nivel).toLowerCase()}
            </option>
          ))}
        </Selector>
        <Selector id="usuario" etiqueta="Quién" value={params.get('usuario') ?? ''} onChange={(e) => filtrar('usuario', e.target.value)}>
          <option value="">Cualquiera</option>
          {op.usuarios.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nombre}
            </option>
          ))}
        </Selector>
        <Selector id="origen" etiqueta="Tipo de cambio" value={params.get('origen') ?? ''} onChange={(e) => filtrar('origen', e.target.value)}>
          <option value="">Todos</option>
          {Object.entries(ORIGEN).map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </Selector>
        <button type="submit" className="sr-only">
          Buscar
        </button>
      </form>

      {cargando && !datos ? (
        <Cargando texto="Cargando historial" />
      ) : error ? (
        <CajaError error={error} alReintentar={recargar} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-texto-suave" role="status">
              {cambios.length === 0
                ? 'No hay cambios con estos filtros.'
                : `Mostrando ${cambios.length} ${cambios.length === 1 ? 'cambio' : 'cambios'}, del más reciente al más antiguo.`}
            </p>
            {hayFiltros && (
              <Boton
                variante="fantasma"
                onClick={() => {
                  setBusqueda('');
                  setParams({}, { replace: true });
                }}
              >
                Quitar filtros
              </Boton>
            )}
          </div>

          {cambios.length > 0 && (
            <div className="tarjeta overflow-x-auto">
              <table className="w-full min-w-max text-sm">
                <thead className="text-left text-xs text-texto-suave">
                  <tr className="border-b border-borde">
                    <th scope="col" className="py-3 pl-4 pr-3 font-semibold">Cuándo</th>
                    <th scope="col" className="px-3 py-3 font-semibold">Estudiante</th>
                    <th scope="col" className="px-3 py-3 font-semibold">Evaluación</th>
                    <th scope="col" className="px-3 py-3 font-semibold">Nota</th>
                    <th scope="col" className="px-3 py-3 pr-4 font-semibold">Quién</th>
                  </tr>
                </thead>
                <tbody>
                  {cambios.map((c) => (
                    <tr key={c.id} className="border-b border-borde/70 align-top">
                      <td className="whitespace-nowrap py-3 pl-4 pr-3 tabular-nums">{fechaHora(c.creadoEn)}</td>
                      <td className="px-3 py-3">
                        <span className="font-semibold">{c.estudiante}</span>
                        <span className="block text-xs text-texto-suave">{c.codigo}</span>
                      </td>
                      <td className="max-w-72 px-3 py-3">
                        <span className="font-semibold" title={c.curso}>
                          {cursoCorto(c.curso)}
                        </span>{' '}
                        en {c.aula}
                        <span className="block text-xs text-texto-suave">
                          {c.tema}, {fechaCorta(c.fechaEvaluacion)}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <Cambio anterior={c.notaAnterior} nueva={c.notaNueva} />
                        {c.origen !== 'REGISTRO' && (
                          <span className="mt-1 block text-xs font-semibold text-texto-suave">{ORIGEN[c.origen]}</span>
                        )}
                      </td>
                      <td className="px-3 py-3 pr-4">{c.usuario ?? 'Cuenta eliminada'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {siguiente && (
            <div className="flex justify-center">
              <Boton onClick={verMas} cargando={cargandoMas}>
                Ver cambios anteriores
              </Boton>
            </div>
          )}
        </>
      )}
    </div>
  );
}
