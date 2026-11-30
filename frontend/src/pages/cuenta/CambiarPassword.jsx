import { useState } from 'react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Boton, Cabecera, Campo, ErrorFormulario, erroresPorCampo, useAviso } from '../../components/ui.jsx';

// Las mismas reglas que la API (services/automatizacion.js): se muestran antes de escribir
const REGLAS = ['Al menos 8 caracteres', 'Letras y números', 'Sin tu nombre, tu correo ni tu DNI'];

function Formulario({ alTerminar }) {
  const { recargarSesion } = useAuth();
  const [v, setV] = useState({ actual: '', nueva: '', repetir: '' });
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const avisar = useAviso();

  const guardar = async (e) => {
    e.preventDefault();
    setErrores({});
    setError(null);
    if (v.nueva !== v.repetir) return setErrores({ repetir: 'No coincide con la contraseña nueva' });
    setGuardando(true);
    try {
      await api('/auth/cambiar-password', { method: 'POST', body: { actual: v.actual, nueva: v.nueva } });
      avisar('Listo: tu contraseña cambió');
      setV({ actual: '', nueva: '', repetir: '' });
      await recargarSesion();
      alTerminar?.();
    } catch (err) {
      const porCampo = erroresPorCampo(err);
      setErrores(porCampo);
      if (!Object.keys(porCampo).length) setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const cambiar = (campo) => (e) => setV((p) => ({ ...p, [campo]: e.target.value }));
  return (
    <form onSubmit={guardar} noValidate className="space-y-4">
      <ErrorFormulario mensaje={error} />
      <Campo id="actual" etiqueta="Contraseña actual (o la temporal que te dieron)" type="password" autoComplete="current-password" value={v.actual} error={errores.actual} onChange={cambiar('actual')} />
      <Campo id="nueva" etiqueta="Contraseña nueva" type="password" autoComplete="new-password" value={v.nueva} error={errores.nueva} onChange={cambiar('nueva')} />
      <Campo id="repetir" etiqueta="Repite la contraseña nueva" type="password" autoComplete="new-password" value={v.repetir} error={errores.repetir} onChange={cambiar('repetir')} />
      <ul className="space-y-1 text-xs text-texto-suave" aria-label="Requisitos de la contraseña">
        {REGLAS.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      <Boton type="submit" variante="primario" cargando={guardando} className="min-h-12 w-full sm:w-auto">
        Guardar contraseña
      </Boton>
    </form>
  );
}

/** Pantalla obligatoria con una contraseña temporal: no deja usar el sistema hasta elegir una propia (HU-34). */
export function CambioObligatorio() {
  const { usuario, cerrarSesion } = useAuth();
  return (
    <div className="grid min-h-dvh place-items-center p-4">
      <main className="tarjeta w-full max-w-md p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-2.5">
          <img src="/icono.svg" alt="" className="size-9" />
          <span className="text-lg font-bold">Ranking Impulso</span>
        </div>
        <h1 className="text-2xl font-bold">Elige tu contraseña</h1>
        <p className="mb-6 mt-1 text-sm text-texto-suave">
          Hola, {usuario.nombre.split(' ')[0]}. Entraste con una contraseña temporal: cámbiala por una que solo tú sepas para seguir.
        </p>
        <Formulario />
        <button type="button" onClick={cerrarSesion} className="mt-6 min-h-11 text-sm font-semibold text-texto-suave hover:text-texto">
          Cerrar sesión
        </button>
      </main>
    </div>
  );
}

/** Mi cuenta: cambiar la contraseña cuando la persona quiera. */
export default function MiCuenta() {
  const { usuario } = useAuth();
  return (
    <div className="space-y-6">
      <Cabecera titulo="Mi cuenta" descripcion={`${usuario.nombre}. Entras con ${usuario.email ?? `tu DNI ${usuario.dni}`}.`} />
      <section className="tarjeta max-w-lg p-6">
        <h2 className="mb-4 font-bold">Cambiar contraseña</h2>
        <Formulario />
      </section>
    </div>
  );
}
