import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '../api.js';
import { Boton, Cabecera, CajaError, Cargando, ErrorFormulario, nombreNivel, useApi, useAviso } from '../components/ui.jsx';

// Estados con su texto completo y la letra corta del botón (el color solo refuerza)
const ESTADOS = [
  { valor: 'PRESENTE', corto: 'P', texto: 'Presente', activo: 'bg-acento text-acento-texto border-acento' },
  { valor: 'TARDE', corto: 'T', texto: 'Tarde', activo: 'bg-zona-impulso text-acento-suave-texto border-zona-impulso' },
  { valor: 'FALTA', corto: 'F', texto: 'Falta', activo: 'bg-peligro text-acento-texto border-peligro' },
  { valor: 'JUSTIFICADA', corto: 'J', texto: 'Falta justificada', activo: 'bg-texto-suave text-acento-texto border-texto-suave' },
];

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
function fechaLarga(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  const dia = new Date(a, m - 1, d).getDay();
  return `${DIAS[dia]} ${d} de ${MESES[m - 1]}`;
}
const finDeSemana = (iso) => {
  const [a, m, d] = iso.split('-').map(Number);
  return [0, 6].includes(new Date(a, m - 1, d).getDay());
};
/** Día hábil anterior (si hoy es sábado o domingo, se propone el viernes). */
function ultimoDiaHabil(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  const f = new Date(a, m - 1, d);
  while ([0, 6].includes(f.getDay())) f.setDate(f.getDate() - 1);
  return f.toLocaleDateString('en-CA');
}

function Lista({ aulaId, fecha }) {
  const { datos, error, cargando, recargar } = useApi(`/asistencia?aula=${aulaId}&fecha=${fecha}`);
  const [estados, setEstados] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [errorGuardar, setErrorGuardar] = useState(null);
  const avisar = useAviso();

  useEffect(() => {
    if (datos) setEstados(Object.fromEntries(datos.estudiantes.map((e) => [e.id, e.estado])));
  }, [datos]);

  if (cargando && !datos) return <Cargando texto="Cargando lista" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { estudiantes, soloLectura, motivoSoloLectura } = datos;
  const tomada = estudiantes.some((e) => e.estado);
  const faltan = estudiantes.filter((e) => !estados[e.id]).length;
  const cambios = estudiantes.filter((e) => estados[e.id] && estados[e.id] !== e.estado);
  const cuenta = (v) => estudiantes.filter((e) => estados[e.id] === v).length;

  const todosPresentes = () =>
    setEstados((p) => Object.fromEntries(estudiantes.map((e) => [e.id, p[e.id] ?? 'PRESENTE'])));

  const guardar = async () => {
    setGuardando(true);
    setErrorGuardar(null);
    try {
      const registros = estudiantes.filter((e) => estados[e.id]).map((e) => ({ estudianteId: e.id, estado: estados[e.id] }));
      await api('/asistencia', { method: 'PUT', body: { aulaId: Number(aulaId), fecha, registros } });
      avisar(`Asistencia del ${fechaLarga(fecha)} guardada`);
      recargar();
    } catch (err) {
      setErrorGuardar(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-4">
      {soloLectura && <p className="rounded-2xl bg-superficie-2 px-4 py-3 text-sm text-texto-suave">{motivoSoloLectura} Solo puedes consultarla.</p>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-texto-suave">
          {ESTADOS.map((e) => `${e.texto} ${cuenta(e.valor)}`).join(', ')}
          {faltan > 0 && `. Sin marcar ${faltan}`}.
        </p>
        {!soloLectura && faltan > 0 && (
          <Boton onClick={todosPresentes}>Marcar presentes a los que faltan</Boton>
        )}
      </div>

      <ol className="tarjeta divide-y divide-borde/70">
        {estudiantes.map((e, i) => (
          <li key={e.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-sm">
              <span className="mr-2 tabular-nums text-texto-suave">{i + 1}</span>
              <span className="font-semibold">
                {e.apellidos}, {e.nombres}
              </span>
            </span>
            <div role="radiogroup" aria-label={`Asistencia de ${e.nombres} ${e.apellidos}`} className="flex gap-1.5">
              {ESTADOS.map((op) => {
                const marcado = estados[e.id] === op.valor;
                return (
                  <button
                    key={op.valor}
                    type="button"
                    role="radio"
                    aria-checked={marcado}
                    aria-label={op.texto}
                    title={op.texto}
                    disabled={soloLectura}
                    onClick={() => setEstados((p) => ({ ...p, [e.id]: op.valor }))}
                    className={`grid size-11 place-items-center rounded-xl border text-sm font-bold transition-colors disabled:cursor-default ${
                      marcado ? op.activo : 'border-borde bg-superficie text-texto-suave enabled:hover:bg-superficie-2'
                    }`}
                  >
                    {op.corto}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ol>

      {!soloLectura && (
        <div className="sticky bottom-4 z-10">
          <div className="tarjeta flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <ErrorFormulario mensaje={errorGuardar} />
            <p className="text-sm text-texto-suave">
              {tomada ? `Ya registrada. ${cambios.length ? `${cambios.length} cambios sin guardar.` : 'Sin cambios.'}` : 'Aún no se registra este día.'}{' '}
              P presente, T tarde, F falta, J justificada.
            </p>
            <Boton variante="primario" cargando={guardando} disabled={!cambios.length} onClick={guardar}>
              Guardar asistencia
            </Boton>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Asistencia() {
  const [params, setParams] = useSearchParams();
  const { datos, error, cargando, recargar } = useApi('/asistencia/aulas');

  if (cargando && !datos) return <Cargando texto="Cargando aulas" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { aulas, hoy } = datos;
  const aulaId = params.get('aula') ?? String(aulas[0]?.id ?? '');
  const fecha = params.get('fecha') ?? ultimoDiaHabil(hoy);
  const cambiar = (cambio) => setParams({ aula: aulaId, fecha, ...cambio }, { replace: true });
  const aula = aulas.find((a) => String(a.id) === aulaId);

  return (
    <div className="space-y-6">
      <Cabecera titulo="Asistencia" descripcion="Marca la asistencia del día. Con ella se calculan solas la asistencia y la puntualidad del mes de cada estudiante." />

      {aulas.length === 0 ? (
        <p className="text-texto-suave">No tienes aulas donde pasar asistencia este año.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-4">
            <label className="text-sm">
              <span className="mb-1 block font-medium">Aula</span>
              <select
                value={aulaId}
                onChange={(e) => cambiar({ aula: e.target.value })}
                className="min-h-11 rounded-xl border border-borde bg-superficie px-3 text-base"
              >
                {aulas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nombre} {nombreNivel(a.nivel).toLowerCase()}
                    {a.esTutor ? ' (tu tutoría)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium">Día</span>
              <input
                type="date"
                max={hoy}
                value={fecha}
                onChange={(e) => e.target.value && cambiar({ fecha: e.target.value })}
                className="min-h-11 rounded-xl border border-borde bg-superficie px-3 text-base"
              />
            </label>
            {fecha !== hoy && (
              <Boton variante="fantasma" onClick={() => cambiar({ fecha: hoy })}>
                Ir a hoy
              </Boton>
            )}
          </div>
          <p className="text-sm font-semibold">
            {aula ? `Aula ${aula.nombre}, ` : ''}
            {fechaLarga(fecha)}
            {finDeSemana(fecha) && <span className="font-normal text-texto-suave"> (fin de semana: revisa que sea el día correcto)</span>}
          </p>
          {aulaId && <Lista key={`${aulaId}-${fecha}`} aulaId={aulaId} fecha={fecha} />}
        </>
      )}
    </div>
  );
}

