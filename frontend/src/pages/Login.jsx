import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../auth.jsx';
import { Boton, Campo, useApi } from '../components/ui.jsx';

const CUENTAS_DEMO = [
  { email: 'tutor.secundaria@impulso.edu.pe', rol: 'Tutora', detalle: '3.° B secundaria' },
  { email: 'docente.matematica@impulso.edu.pe', rol: 'Profesor', detalle: 'Matemática, secundaria' },
  { email: 'estudiante.secundaria@impulso.edu.pe', rol: 'Estudiante', detalle: '3.° B, Zona Impulso' },
  { email: 'tutor.primaria@impulso.edu.pe', rol: 'Tutor', detalle: '5.° A primaria' },
  { email: 'estudiante.primaria@impulso.edu.pe', rol: 'Estudiante', detalle: '5.° A, Zona Destacada' },
  { email: 'director@impulso.edu.pe', rol: 'Directora', detalle: 'Todo el colegio' },
  { email: 'subdireccion.primaria@impulso.edu.pe', rol: 'Subdirectora', detalle: 'Solo primaria' },
  { email: '40000261', rol: 'Familia (entra con DNI)', detalle: 'Padre de dos hermanos' },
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
  const colegio = useApi('/colegio');

  // Vuelve a la página pedida (ej. tras vencer la sesión); si cerró sesión a mano, va al inicio.
  const destino = (!cierreManual && location.state?.desde) || '/';
  if (usuario) return <Navigate to={destino} replace />;

  const enviar = async (e) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Ingresa tu correo o DNI y tu contraseña.');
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
    <div className="grid min-h-dvh place-items-center p-4 sm:p-8">
      <div className="tarjeta grid w-full max-w-5xl overflow-hidden lg:grid-cols-[1.1fr_1fr]">
        {/* Panel con una captura real del sistema */}
        <section className="hidden flex-col justify-between bg-acento-suave p-10 lg:flex">
          <div className="flex items-center gap-2.5">
            <img src="/icono.svg" alt="" className="size-9" />
            <span className="text-lg font-bold text-acento-suave-texto">Ranking Impulso</span>
          </div>
          <div className="my-8">
            <h2 className="text-2xl font-bold leading-snug text-acento-suave-texto">
              El ranking del aula sirve para decidir qué apoyo necesita cada estudiante.
            </h2>
            <p className="mt-3 text-sm text-acento-suave-texto/80">
              Cada mes el tutor registra notas, hábitos y convivencia. El sistema calcula el índice, el puesto y la zona de
              cada estudiante.
            </p>
          </div>
          <img
            src="/captura-ranking.png"
            alt="Pantalla del ranking de un aula con la distribución por zonas"
            className="w-full rounded-2xl shadow-xl ring-1 ring-black/5"
          />
        </section>

        <section className="p-6 sm:p-10">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <img src="/icono.svg" alt="" className="size-9" />
            <span className="text-lg font-bold">Ranking Impulso</span>
          </div>
          <h1 className="text-2xl font-bold">Iniciar sesión</h1>
          <p className="mt-1 text-sm text-texto-suave">
            {colegio.datos?.nombre && colegio.datos.nombre !== 'Ranking Impulso' ? `${colegio.datos.nombre}: portal` : 'Portal'} de notas
            para estudiantes, familias, profesores, tutores y dirección
          </p>

          <form onSubmit={enviar} noValidate className="mt-6">
            {(error || aviso) && (
              <p role="alert" className="mb-4 rounded-xl bg-peligro-suave px-4 py-3 text-sm text-peligro">
                {error || aviso}
              </p>
            )}
            <div className="space-y-4">
              <Campo
                id="email"
                etiqueta="Correo o DNI"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="nombre@impulso.edu.pe o tu DNI"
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
            <Boton type="submit" variante="primario" cargando={enviando} className="mt-6 min-h-12 w-full">
              Ingresar
            </Boton>
            <div className="mt-3 flex flex-wrap justify-between gap-x-4">
              <Link to="/recuperar" className="inline-flex min-h-11 items-center text-sm font-semibold text-acento hover:underline">
                ¿Olvidaste tu contraseña?
              </Link>
              <Link to="/presentacion" className="inline-flex min-h-11 items-center text-sm font-semibold text-acento hover:underline">
                Ver la presentación del producto
              </Link>
            </div>
          </form>

          {mostrarDemo && (
            <div className="mt-8 border-t border-borde pt-6 text-sm">
              <p className="font-semibold">Cuentas de prueba</p>
              <p className="text-texto-suave">Toca una para llenar el formulario. Contraseña: Impulso2026</p>
              <ul className="mt-3 grid gap-1 sm:grid-cols-2">
                {CUENTAS_DEMO.map((c) => (
                  <li key={c.email}>
                    <button
                      type="button"
                      onClick={() => {
                        setEmail(c.email);
                        setPassword('Impulso2026');
                      }}
                      title={c.email}
                      className="w-full rounded-xl px-3 py-2 text-left hover:bg-superficie-2"
                    >
                      <span className="block font-semibold">{c.rol}</span>
                      <span className="block text-xs text-texto-suave">{c.detalle}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
