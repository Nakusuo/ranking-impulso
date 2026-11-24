import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../auth.jsx';
import { Boton, Campo } from '../components/ui.jsx';

const CUENTAS_DEMO = [
  { email: 'tutor.secundaria@impulso.edu.pe', rol: 'Tutora de 3.° B, secundaria' },
  { email: 'tutor.primaria@impulso.edu.pe', rol: 'Tutor de 5.° A, primaria' },
  { email: 'director@impulso.edu.pe', rol: 'Directora, ve todas las aulas' },
];
const mostrarDemo = import.meta.env.VITE_MOSTRAR_CUENTAS_DEMO !== 'false';

export default function Login() {
  const { usuario, iniciarSesion, aviso, cierreManual } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);

  // Vuelve a la página pedida (ej. tras vencer la sesión); si cerró sesión a mano, va al inicio.
  const destino = (!cierreManual && location.state?.desde) || '/';
  if (usuario) return <Navigate to={destino} replace />;

  const enviar = async (e) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Ingresa tu correo y tu contraseña.');
      return;
    }
    setEnviando(true);
    try {
      await iniciarSesion(email.trim(), password);
      navigate(destino, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <img src="/icono.svg" alt="" className="size-10" />
          <div>
            <h1 className="text-2xl font-bold">Ranking Impulso</h1>
            <p className="text-sm text-texto-suave">Acceso para tutores y dirección</p>
          </div>
        </div>

        <form onSubmit={enviar} noValidate className="rounded-xl border border-borde bg-superficie p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold">Iniciar sesión</h2>
          {(error || aviso) && (
            <p role="alert" className="mb-4 rounded-lg bg-peligro-suave px-3 py-2 text-sm text-peligro">
              {error || aviso}
            </p>
          )}
          <div className="space-y-4">
            <Campo
              id="email"
              etiqueta="Correo"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Campo
              id="password"
              etiqueta="Contraseña"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <Boton type="submit" variante="primario" cargando={enviando} className="mt-6 w-full">
            Ingresar
          </Boton>
        </form>

        {mostrarDemo && (
          <div className="mt-4 rounded-xl border border-borde bg-superficie p-4 text-sm">
            <p className="font-semibold">Cuentas de prueba</p>
            <p className="mb-2 text-texto-suave">Contraseña de todas: Impulso2026</p>
            <ul className="space-y-1">
              {CUENTAS_DEMO.map((c) => (
                <li key={c.email}>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail(c.email);
                      setPassword('Impulso2026');
                    }}
                    className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-superficie-2"
                  >
                    <span className="block font-medium">{c.email}</span>
                    <span className="block text-texto-suave">{c.rol}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
