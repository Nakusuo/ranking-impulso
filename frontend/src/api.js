// Cliente de la API: todas las peticiones pasan por aquí.
// Agrega el token JWT y convierte los errores en mensajes claros.

const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');
const CLAVE_TOKEN = 'ranking-impulso.token';

export class ApiError extends Error {
  constructor(mensaje, status, detalles) {
    super(mensaje);
    this.status = status;
    this.detalles = detalles;
  }
}

export const tokenGuardado = {
  get() {
    try {
      return localStorage.getItem(CLAVE_TOKEN);
    } catch {
      return null;
    }
  },
  set(token) {
    try {
      localStorage.setItem(CLAVE_TOKEN, token);
    } catch {
      /* sin almacenamiento: la sesión dura hasta recargar */
    }
  },
  borrar() {
    try {
      localStorage.removeItem(CLAVE_TOKEN);
    } catch {
      /* nada */
    }
  },
};

/** Lee la fecha de vencimiento (exp) del token sin verificar la firma (eso lo hace la API). */
export function vencimientoToken(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload.exp ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

let alNoAutorizado = () => {};
export const configurarNoAutorizado = (fn) => {
  alNoAutorizado = fn;
};

let tokenEnMemoria = tokenGuardado.get();
export const usarToken = (token) => {
  tokenEnMemoria = token;
  if (token) tokenGuardado.set(token);
  else tokenGuardado.borrar();
};

export async function api(ruta, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (tokenEnMemoria) headers.Authorization = `Bearer ${tokenEnMemoria}`;

  let res;
  try {
    res = await fetch(`${BASE}/api${ruta}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      'No se pudo conectar con el servidor. Si es la primera visita del día, espera unos segundos y vuelve a intentar.',
      0,
    );
  }

  if (res.status === 204) return null;
  const datos = await res.json().catch(() => null);
  if (!res.ok) {
    const mensaje = datos?.error || `Error ${res.status}`;
    // Token vencido o inválido en una ruta privada → cerrar sesión
    if (res.status === 401 && tokenEnMemoria && ruta !== '/auth/login') alNoAutorizado(mensaje);
    throw new ApiError(mensaje, res.status, datos?.detalles);
  }
  return datos;
}
