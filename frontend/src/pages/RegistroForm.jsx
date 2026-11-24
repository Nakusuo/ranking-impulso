import { useState } from 'react';
import { api } from '../api.js';
import { Boton, Campo, Confirmar, useAviso } from '../components/ui.jsx';

const HABITOS = [
  ['asistenciaPct', 'asistencia_pct', 'Asistencia'],
  ['puntualidadPct', 'puntualidad_pct', 'Puntualidad'],
  ['tareasPct', 'tareas_pct', 'Tareas entregadas'],
  ['lecturaPct', 'lectura_pct', 'Hora de lectura'],
];
const CONVIVENCIA = [
  ['convParticipacion', 'conv_participacion', 'Participación'],
  ['convRespeto', 'conv_respeto', 'Respeto'],
  ['convEquipo', 'conv_equipo', 'Trabajo en equipo'],
];
const NIVELES_RUBRICA = ['', '1, en inicio', '2, en proceso', '3, logrado', '4, destacado'];

function valoresIniciales(registro, cursos) {
  const v = { notas: {} };
  for (const c of cursos) v.notas[c.id] = '';
  for (const [clave] of HABITOS) v[clave] = '';
  for (const [clave] of CONVIVENCIA) v[clave] = '3';
  if (registro) {
    for (const n of registro.notas) v.notas[n.cursoId] = String(n.nota);
    for (const [clave, campo] of [...HABITOS, ...CONVIVENCIA]) v[clave] = String(registro[campo]);
  }
  return v;
}

function validar(v, cursos) {
  const errores = {};
  const notas = [];
  for (const c of cursos) {
    const t = v.notas[c.id];
    if (t === '') continue;
    const n = Number(t);
    if (!Number.isInteger(n) || n < 0 || n > 20) errores[`nota-${c.id}`] = 'Entero de 0 a 20';
    else notas.push({ cursoId: c.id, nota: n });
  }
  if (notas.length === 0 && !Object.keys(errores).length) errores.notas = 'Registra al menos una nota.';
  for (const [clave] of HABITOS) {
    const n = Number(v[clave]);
    if (v[clave] === '' || !Number.isInteger(n) || n < 0 || n > 100) errores[clave] = 'Entero de 0 a 100';
  }
  return { errores, notas };
}

/** Lleva el cursor al primer campo con error, en el orden del formulario. */
function enfocarPrimerError(errs) {
  const orden = [...document.querySelectorAll('dialog[open] input')].map((el) => el.id);
  const primero = orden.find((id) => errs[id]) ?? (errs.notas ? orden[0] : null);
  if (primero) document.getElementById(primero)?.focus();
}

export default function RegistroForm({ estudiante, periodo, cursos, alGuardar, alCerrar }) {
  const registro = estudiante.registro;
  const [v, setV] = useState(() => valoresIniciales(registro, cursos));
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const avisar = useAviso();

  const cambiar = (clave, valor) => setV((prev) => ({ ...prev, [clave]: valor }));
  const cambiarNota = (cursoId, valor) => setV((prev) => ({ ...prev, notas: { ...prev.notas, [cursoId]: valor } }));

  const guardar = async (e) => {
    e.preventDefault();
    const { errores: errs, notas } = validar(v, cursos);
    setErrores(errs);
    setErrorGeneral(null);
    if (Object.keys(errs).length) {
      enfocarPrimerError(errs);
      return;
    }

    const cuerpo = { notas };
    for (const [clave] of [...HABITOS, ...CONVIVENCIA]) cuerpo[clave] = Number(v[clave]);
    setGuardando(true);
    try {
      if (registro) {
        await api(`/registros/${registro.id}`, { method: 'PUT', body: cuerpo });
      } else {
        await api('/registros', {
          method: 'POST',
          body: { ...cuerpo, estudianteId: estudiante.id, periodoId: periodo.id },
        });
      }
      avisar(`Registro de ${estudiante.nombres} guardado`);
      alGuardar();
    } catch (err) {
      setErrorGeneral(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const borrar = async () => {
    setBorrando(true);
    try {
      await api(`/registros/${registro.id}`, { method: 'DELETE' });
      avisar(`Registro de ${estudiante.nombres} eliminado`);
      alGuardar();
    } catch (err) {
      setErrorGeneral(err.message);
      setConfirmarBorrar(false);
    } finally {
      setBorrando(false);
    }
  };

  return (
    <form onSubmit={guardar} noValidate className="space-y-6">
      {errorGeneral && (
        <p role="alert" className="rounded-lg bg-peligro-suave px-3 py-2 text-sm text-peligro">
          {errorGeneral}
        </p>
      )}

      <fieldset>
        <legend className="font-semibold">Notas del mes (0 a 20)</legend>
        <p className="mb-3 text-xs text-texto-suave">Los cursos priorizados valen doble en el promedio. Deja vacío un curso no evaluado.</p>
        {errores.notas && <p className="mb-2 text-sm text-peligro">{errores.notas}</p>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {cursos.map((c) => (
            <Campo
              key={c.id}
              id={`nota-${c.id}`}
              etiqueta={c.nombre}
              ayuda={c.priorizado ? 'Priorizado' : undefined}
              type="number"
              inputMode="numeric"
              min={0}
              max={20}
              value={v.notas[c.id]}
              error={errores[`nota-${c.id}`]}
              onChange={(e) => cambiarNota(c.id, e.target.value)}
            />
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3 font-semibold">Hábitos (% del mes)</legend>
        <div className="grid grid-cols-2 gap-3">
          {HABITOS.map(([clave, , texto]) => (
            <Campo
              key={clave}
              id={clave}
              etiqueta={texto}
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              value={v[clave]}
              error={errores[clave]}
              onChange={(e) => cambiar(clave, e.target.value)}
            />
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3 font-semibold">Convivencia (rúbrica del tutor)</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {CONVIVENCIA.map(([clave, , texto]) => (
            <label key={clave} className="text-sm">
              <span className="mb-1 block font-medium">{texto}</span>
              <select
                value={v[clave]}
                onChange={(e) => cambiar(clave, e.target.value)}
                className="min-h-10 w-full rounded-lg border border-borde bg-superficie px-3 text-base"
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {NIVELES_RUBRICA[n]}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col-reverse gap-2 border-t border-borde pt-4 sm:flex-row sm:items-center">
        {registro && (
          <Boton type="button" variante="peligro" onClick={() => setConfirmarBorrar(true)} className="sm:mr-auto">
            Eliminar registro
          </Boton>
        )}
        <Boton type="button" onClick={alCerrar} className={registro ? '' : 'sm:ml-auto'}>
          Cancelar
        </Boton>
        <Boton type="submit" variante="primario" cargando={guardando}>
          Guardar registro
        </Boton>
      </div>

      <Confirmar
        abierto={confirmarBorrar}
        titulo="Eliminar registro"
        mensaje={`Se borrarán las notas, hábitos y convivencia de ${estudiante.nombres} en este mes. El ranking se recalculará sin este estudiante.`}
        textoConfirmar="Eliminar registro"
        cargando={borrando}
        alConfirmar={borrar}
        alCerrar={() => setConfirmarBorrar(false)}
      />
    </form>
  );
}
