import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation } from 'react-router';
import { api, configurarNoAutorizado, tokenGuardado, usarToken, vencimientoToken } from './api.js';
import { Cargando, fijarHoy } from './components/ui.jsx';
import { CambioObligatorio } from './pages/cuenta/CambiarPassword.jsx';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuarioEstado] = useState(null);
  // Cada vez que llegan los datos de la sesión, se guarda el "hoy" del sistema
  const setUsuario = useCallback((u) => {
    if (u?.hoy) fijarHoy(u.hoy);
    setUsuarioEstado(u);
  }, []);
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState(null); // mensaje para mostrar en el login (ej. sesión vencida)
  const [cierreManual, setCierreManual] = useState(false); // cerró sesión con el botón
  const temporizador = useRef(null);

  const cerrarSesion = useCallback((mensaje = null, manual = false) => {
    clearTimeout(temporizador.current);
    usarToken(null);
    setUsuario(null);
    setAviso(mensaje);
    setCierreManual(manual);
  }, []);

  // Cierra la sesión sola cuando el token vence
  const programarVencimiento = useCallback(
    (token) => {
      clearTimeout(temporizador.current);
      const vence = vencimientoToken(token);
      if (!vence) return;
      const restante = vence - Date.now();
      if (restante <= 0) return cerrarSesion('Tu sesión expiró. Vuelve a iniciar sesión.');
      temporizador.current = setTimeout(
        () => cerrarSesion('Tu sesión expiró. Vuelve a iniciar sesión.'),
        Math.min(restante, 2_147_000_000),
      );
    },
    [cerrarSesion],
  );

  useEffect(() => {
    configurarNoAutorizado((mensaje) => cerrarSesion(mensaje));
    const token = tokenGuardado.get();
    const vence = token && vencimientoToken(token);
    if (!token || (vence && vence <= Date.now())) {
      usarToken(null);
      setCargando(false);
      return;
    }
    // Valida el token guardado con la API
    api('/auth/me')
      .then((u) => {
        setUsuario(u);
        programarVencimiento(token);
      })
      .catch(() => usarToken(null))
      .finally(() => setCargando(false));
    return () => clearTimeout(temporizador.current);
  }, [cerrarSesion, programarVencimiento]);

  // Vuelve a leer los datos de la sesión (ej. contadores del menú después de marcar algo como leído)
  const recargarSesion = useCallback(() => api('/auth/me').then(setUsuario).catch(() => {}), []);

  const iniciarSesion = async (email, password) => {
    const { token, usuario: u } = await api('/auth/login', { method: 'POST', body: { email, password } });
    usarToken(token);
    programarVencimiento(token);
    setAviso(null);
    setUsuario(u);
  };

  return (
    <AuthContext.Provider value={{ usuario, cargando, aviso, cierreManual, iniciarSesion, recargarSesion, cerrarSesion: () => cerrarSesion(null, true) }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

/** Protege una ruta del front: sin sesión, redirige al login. */
export function RutaPrivada({ children }) {
  const { usuario, cargando } = useAuth();
  const location = useLocation();
  if (cargando) return <Cargando texto="Verificando sesión" />;
  if (!usuario) return <Navigate to="/login" replace state={{ desde: location.pathname + location.search }} />;
  // Con una contraseña temporal, lo primero es elegir una propia (la API tampoco deja hacer nada más)
  if (usuario.debeCambiarPassword) return <CambioObligatorio />;
  return children;
}
