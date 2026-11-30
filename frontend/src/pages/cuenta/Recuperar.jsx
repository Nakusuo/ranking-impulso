import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api.js';
import { Boton, Campo, ErrorFormulario } from '../../components/ui.jsx';

/** "Olvidé mi contraseña": deja un pedido para que la dirección o el tutor den una temporal (sin correo, HU-34). */
export default function Recuperar() {
  const [usuario, setUsuario] = useState('');
  const [error, setError] = useState(null);
  const [listo, setListo] = useState(null);
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    if (usuario.trim().length < 3) return setError('Escribe tu correo o tu DNI');
    setEnviando(true);
    setError(null);
    try {
      const r = await api('/auth/recuperar', { method: 'POST', body: { usuario } });
      setListo(r.mensaje);
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="grid min-h-dvh place-items-center p-4">
      <main className="tarjeta w-full max-w-md p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-2.5">
          <img src="/icono.svg" alt="" className="size-9" />
          <span className="text-lg font-bold">Ranking Impulso</span>
        </div>
        <h1 className="text-2xl font-bold">¿Olvidaste tu contraseña?</h1>
        {listo ? (
          <p role="status" className="mt-4 rounded-xl bg-acento-suave px-4 py-3 text-sm text-acento-suave-texto">
            {listo}
          </p>
        ) : (
          <>
            <p className="mb-6 mt-1 text-sm text-texto-suave">
              Escribe tu correo o tu DNI. El colegio te dará una contraseña temporal en persona; al entrar, elegirás una nueva.
            </p>
            <form onSubmit={enviar} noValidate className="space-y-4">
              <ErrorFormulario mensaje={error} />
              <Campo id="usuario" etiqueta="Correo o DNI" autoComplete="username" autoCapitalize="none" spellCheck={false} value={usuario} onChange={(e) => setUsuario(e.target.value)} />
              <Boton type="submit" variante="primario" cargando={enviando} className="min-h-12 w-full">
                Pedir contraseña nueva
              </Boton>
            </form>
          </>
        )}
        <Link to="/login" className="mt-6 inline-flex min-h-11 items-center text-sm font-semibold text-acento hover:underline">
          Volver a iniciar sesión
        </Link>
      </main>
    </div>
  );
}
