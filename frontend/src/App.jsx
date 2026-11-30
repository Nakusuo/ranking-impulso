import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation, useMatch, useSearchParams } from 'react-router';
import { RutaPrivada, useAuth } from './auth.jsx';
import { Cargando, fechaHoy, iniciales, useApi } from './components/ui.jsx';
import {
  IconoBeneficio,
  IconoCerrar,
  IconoCursos,
  IconoAsistencia,
  IconoCorreccion,
  IconoInicio,
  IconoLibreta,
  IconoMensaje,
  IconoMenu,
  IconoNotas,
  IconoRefuerzo,
  IconoSalir,
} from './components/Iconos.jsx';
import { SECCIONES_ADMIN, SECCIONES_AULA, SECCIONES_DIRECCION, esDireccion, textoRol } from './components/secciones.js';
import Login from './pages/Login.jsx';
import Inicio from './pages/Inicio.jsx';
import AulaLayout from './pages/AulaLayout.jsx';
import Ranking from './pages/Ranking.jsx';
import Notas from './pages/Notas.jsx';
import Registros from './pages/Registros.jsx';
import Beneficios from './pages/Beneficios.jsx';
import Estudiantes from './pages/Estudiantes.jsx';
import MisCursos from './pages/MisCursos.jsx';
import RegistroNotas from './pages/RegistroNotas.jsx';
import Asistencia from './pages/Asistencia.jsx';
import Libreta from './pages/Libreta.jsx';
import MiLibreta from './pages/estudiante/MiLibreta.jsx';
import Correcciones from './pages/admin/Correcciones.jsx';
import AdminFamilias from './pages/admin/Familias.jsx';
import Familias from './pages/Familias.jsx';
import InicioFamilia from './pages/familia/InicioFamilia.jsx';
import Hijo, { LibretaHijo } from './pages/familia/Hijo.jsx';
import MensajesFamilia from './pages/familia/Mensajes.jsx';
import MiAvance from './pages/estudiante/MiAvance.jsx';
import MisNotas from './pages/estudiante/MisNotas.jsx';
import MisBeneficios from './pages/estudiante/MisBeneficios.jsx';
import AdminColegio from './pages/admin/Colegio.jsx';
import AdminCursos from './pages/admin/Cursos.jsx';
import AdminAulas from './pages/admin/Aulas.jsx';
import AdminPersonal from './pages/admin/Personal.jsx';
import CambioAnio from './pages/admin/CambioAnio.jsx';
import Panel from './pages/direccion/Panel.jsx';
import AvanceNotas from './pages/direccion/AvanceNotas.jsx';
import Auditoria from './pages/direccion/Auditoria.jsx';
import CursoAula from './pages/docente/CursoAula.jsx';
import FichaEstudiante from './pages/docente/FichaEstudiante.jsx';
import Reforzamiento from './pages/docente/Reforzamiento.jsx';
import Observaciones from './pages/Observaciones.jsx';
import Alertas from './pages/Alertas.jsx';
import Mentorias from './pages/Mentorias.jsx';
import MiCuenta from './pages/cuenta/CambiarPassword.jsx';
import Recuperar from './pages/cuenta/Recuperar.jsx';
import Claves from './pages/cuenta/Claves.jsx';

// La presentación del producto se carga aparte: no suma peso al sistema
const Presentacion = lazy(() => import('./pages/presentacion/Presentacion.jsx'));

function Enlace({ to, Icono, children, end, cuenta }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors ${
          isActive ? 'bg-acento-suave text-acento-suave-texto' : 'text-texto-suave hover:bg-superficie-2 hover:text-texto'
        }`
      }
    >
      <Icono />
      <span className="flex-1">{children}</span>
      {cuenta > 0 && (
        <span className="rounded-full bg-rosa px-2 py-0.5 text-xs font-bold tabular-nums text-texto">
          {cuenta}
          <span className="sr-only"> pendientes</span>
        </span>
      )}
    </NavLink>
  );
}

/** Secciones del aula abierta (solo tutor y dirección). */
function MenuAula() {
  const { usuario } = useAuth();
  const [params] = useSearchParams();
  const enAula = useMatch('/aulas/:aulaId/*');
  const aulaId = enAula?.params.aulaId;
  const { datos: aula } = useApi(aulaId ? `/aulas/${aulaId}` : null);
  if (!aulaId) return null;
  const periodo = params.get('periodo');
  return (
    <div className="mt-6">
      <div className="mb-2 px-3">
        <p className="text-sm font-bold">{aula ? `Aula ${aula.nombre}` : 'Aula'}</p>
        {aula && (
          <p className="text-xs text-texto-suave">
            {aula.nivel === 'PRIMARIA' ? 'Primaria' : 'Secundaria'} {aula.anio}
          </p>
        )}
      </div>
      <div className="space-y-1">
        {SECCIONES_AULA.map(({ ruta, texto, Icono }) => (
          <Enlace
            key={ruta}
            to={`/aulas/${aulaId}/${ruta}${periodo ? `?periodo=${periodo}` : ''}`}
            Icono={Icono}
            cuenta={ruta === 'observaciones' && aula?.tutor_id === usuario.id ? usuario.observacionesSinLeer : 0}
          >
            {texto}
          </Enlace>
        ))}
      </div>
    </div>
  );
}

function MenuLateral({ alNavegar }) {
  const { usuario, cerrarSesion } = useAuth();
  const rol = usuario.rol;
  // Un docente puede ser tutor de un aula, dictar cursos, o ambas cosas (en primaria es lo común)
  const direccion = esDireccion(usuario);
  const veInicio = direccion || usuario.esTutor;
  const dictaCursos = rol === 'DOCENTE' && (usuario.dictaCursos || !usuario.esTutor);

  return (
    <nav aria-label="Menú principal" className="flex h-full flex-col" onClick={(e) => e.target.closest('a') && alNavegar?.()}>
      <Link to="/" className="mb-8 flex items-center gap-2.5 px-2">
        <img src="/icono.svg" alt="" className="size-9" />
        <span className="text-lg font-bold">Ranking Impulso</span>
      </Link>

      <div className="space-y-1">
        {rol === 'APODERADO' ? (
          <>
            <Enlace to="/" Icono={IconoInicio} end>
              Mis hijos
            </Enlace>
            <Enlace to="/mensajes" Icono={IconoMensaje}>
              Mensajes
            </Enlace>
          </>
        ) : rol === 'ESTUDIANTE' ? (
          <>
            <Enlace to="/" Icono={IconoInicio} end>
              Mi avance
            </Enlace>
            <Enlace to="/mis-notas" Icono={IconoNotas}>
              Mis notas
            </Enlace>
            <Enlace to="/mi-libreta" Icono={IconoLibreta}>
              Mi libreta
            </Enlace>
            <Enlace to="/mis-beneficios" Icono={IconoBeneficio}>
              Beneficios e impulsos
            </Enlace>
          </>
        ) : (
          <>
            {veInicio && (
              <Enlace to="/" Icono={IconoInicio} end>
                Inicio
              </Enlace>
            )}
            {dictaCursos && (
              <Enlace to={veInicio ? '/cursos' : '/'} Icono={IconoCursos} end={!veInicio}>
                Mis cursos
              </Enlace>
            )}
            {rol === 'DOCENTE' && usuario.dictaCursos && (
              <Enlace to="/reforzamiento" Icono={IconoRefuerzo}>
                Reforzamiento
              </Enlace>
            )}
            {(direccion || usuario.esTutor || usuario.dictaCursos) && (
              <Enlace to="/asistencia" Icono={IconoAsistencia}>
                Asistencia
              </Enlace>
            )}
          </>
        )}
      </div>

      {veInicio && <MenuAula />}

      {direccion && (
        <div className="mt-6">
          <p className="mb-2 px-3 text-sm font-bold">Seguimiento</p>
          <div className="space-y-1">
            {SECCIONES_DIRECCION.map(({ ruta, texto, Icono }) => (
              <Enlace key={ruta} to={ruta} Icono={Icono}>
                {ruta === '/panel' && rol === 'SUBDIRECTOR' ? `Panel de ${usuario.nivel === 'PRIMARIA' ? 'primaria' : 'secundaria'}` : texto}
              </Enlace>
            ))}
            {rol === 'SUBDIRECTOR' && (
              <Enlace to="/admin/correcciones" Icono={IconoCorreccion} cuenta={usuario.correccionesPendientes}>
                Correcciones
              </Enlace>
            )}
          </div>
        </div>
      )}

      {rol === 'DIRECTOR' && (
        <div className="mt-6">
          <p className="mb-2 px-3 text-sm font-bold">Administración</p>
          <div className="space-y-1">
            {SECCIONES_ADMIN.map(({ ruta, texto, Icono }) => (
              <Enlace key={ruta} to={ruta} Icono={Icono} cuenta={ruta === '/admin/correcciones' ? usuario.correccionesPendientes : 0}>
                {texto}
              </Enlace>
            ))}
          </div>
        </div>
      )}

      <div className="mt-auto pt-6">
        <button
          onClick={cerrarSesion}
          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-texto-suave hover:bg-superficie-2 hover:text-texto"
        >
          <IconoSalir />
          Cerrar sesión
        </button>
      </div>
    </nav>
  );
}

function Marco() {
  const { usuario } = useAuth();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const location = useLocation();
  useEffect(() => setMenuAbierto(false), [location.pathname]);

  return (
    <div className="min-h-dvh lg:pl-72 print:pl-0">
      {/* Menú fijo en escritorio */}
      <aside className="fixed inset-y-4 left-4 hidden w-64 overflow-y-auto rounded-3xl bg-superficie p-5 shadow-tarjeta lg:block print:hidden">
        <MenuLateral />
      </aside>

      {/* Menú desplegable en celular */}
      {menuAbierto && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button aria-label="Cerrar menú" className="absolute inset-0 bg-texto/40" onClick={() => setMenuAbierto(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] overflow-y-auto bg-superficie p-5 shadow-2xl">
            <button
              onClick={() => setMenuAbierto(false)}
              aria-label="Cerrar menú"
              className="absolute right-3 top-4 grid size-10 place-items-center rounded-full text-texto-suave hover:bg-superficie-2"
            >
              <IconoCerrar />
            </button>
            <MenuLateral alNavegar={() => setMenuAbierto(false)} />
          </aside>
        </div>
      )}

      <div className="mx-auto max-w-6xl px-4 pb-10 lg:px-6">
        <header className="flex items-center justify-between gap-4 py-4 lg:py-6 print:hidden">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMenuAbierto(true)}
              aria-label="Abrir menú"
              className="grid size-10 place-items-center rounded-full bg-superficie shadow-tarjeta lg:hidden"
            >
              <IconoMenu />
            </button>
            <p className="hidden text-sm text-texto-suave sm:block">{fechaHoy()}</p>
          </div>
          <Link
            to="/mi-cuenta"
            title="Mi cuenta: cambiar contraseña"
            className="flex items-center gap-3 rounded-full bg-superficie py-1.5 pl-1.5 pr-4 shadow-tarjeta hover:bg-superficie-2"
          >
            <span className="grid size-9 place-items-center rounded-full bg-acento-suave text-sm font-bold text-acento-suave-texto">
              {iniciales(usuario.nombre)}
            </span>
            <span className="text-sm leading-tight">
              <span className="block font-semibold">{usuario.nombre}</span>
              <span className="block text-xs text-texto-suave">{textoRol(usuario)}</span>
            </span>
          </Link>
        </header>
        <main>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

/** La página de inicio depende del rol. */
function InicioPorRol() {
  const { usuario } = useAuth();
  if (usuario.rol === 'ESTUDIANTE') return <MiAvance />;
  if (usuario.rol === 'APODERADO') return <InicioFamilia />;
  if (usuario.rol === 'DOCENTE' && !usuario.esTutor) return <MisCursos />;
  return <Inicio />;
}

/** Restringe una pantalla a ciertos roles; a los demás los lleva a su inicio. */
function SoloRoles({ roles, children }) {
  const { usuario } = useAuth();
  return roles.includes(usuario.rol) ? children : <Navigate to="/" replace />;
}

// El tutor es un DOCENTE: la API revisa además que el aula sea suya.
const GESTION = ['DOCENTE', 'DIRECTOR', 'SUBDIRECTOR'];
const PROFESORES = ['DOCENTE', 'DIRECTOR', 'SUBDIRECTOR'];
const DIRECCION = ['DIRECTOR'];
const SEGUIMIENTO = ['DIRECTOR', 'SUBDIRECTOR'];

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/recuperar" element={<Recuperar />} />
      <Route
        path="/presentacion"
        element={
          <Suspense fallback={<Cargando texto="Cargando presentación" />}>
            <Presentacion />
          </Suspense>
        }
      />
      <Route
        element={
          <RutaPrivada>
            <Marco />
          </RutaPrivada>
        }
      >
        <Route index element={<InicioPorRol />} />
        <Route path="mi-cuenta" element={<MiCuenta />} />
        <Route path="claves" element={<SoloRoles roles={GESTION}><Claves /></SoloRoles>} />
        <Route path="cursos" element={<SoloRoles roles={PROFESORES}><MisCursos /></SoloRoles>} />
        <Route path="cursos/:aulaId/:cursoId" element={<SoloRoles roles={PROFESORES}><RegistroNotas /></SoloRoles>} />
        <Route path="cursos/:aulaId/:cursoId/aula" element={<SoloRoles roles={PROFESORES}><CursoAula /></SoloRoles>} />
        <Route path="cursos/:aulaId/:cursoId/estudiantes/:estudianteId" element={<SoloRoles roles={PROFESORES}><FichaEstudiante /></SoloRoles>} />
        <Route path="reforzamiento" element={<SoloRoles roles={['DOCENTE']}><Reforzamiento /></SoloRoles>} />
        <Route path="panel" element={<SoloRoles roles={SEGUIMIENTO}><Panel /></SoloRoles>} />
        <Route path="avance-notas" element={<SoloRoles roles={SEGUIMIENTO}><AvanceNotas /></SoloRoles>} />
        <Route path="auditoria" element={<SoloRoles roles={SEGUIMIENTO}><Auditoria /></SoloRoles>} />
        <Route path="asistencia" element={<SoloRoles roles={PROFESORES}><Asistencia /></SoloRoles>} />
        <Route path="mi-libreta" element={<SoloRoles roles={['ESTUDIANTE']}><MiLibreta /></SoloRoles>} />
        <Route path="familia/:id" element={<SoloRoles roles={['APODERADO']}><Hijo /></SoloRoles>} />
        <Route path="familia/:id/libreta" element={<SoloRoles roles={['APODERADO']}><LibretaHijo /></SoloRoles>} />
        <Route path="mensajes" element={<SoloRoles roles={['APODERADO']}><MensajesFamilia /></SoloRoles>} />
        <Route path="mis-notas" element={<SoloRoles roles={['ESTUDIANTE']}><MisNotas /></SoloRoles>} />
        <Route path="mis-beneficios" element={<SoloRoles roles={['ESTUDIANTE']}><MisBeneficios /></SoloRoles>} />
        <Route path="aulas/:aulaId" element={<SoloRoles roles={GESTION}><AulaLayout /></SoloRoles>}>
          <Route index element={<Navigate to="ranking" replace />} />
          <Route path="ranking" element={<Ranking />} />
          <Route path="notas" element={<Notas />} />
          <Route path="libreta" element={<Libreta />} />
          <Route path="registro" element={<Registros />} />
          <Route path="beneficios" element={<Beneficios />} />
          <Route path="estudiantes" element={<Estudiantes />} />
          <Route path="familias" element={<Familias />} />
          <Route path="observaciones" element={<Observaciones />} />
          <Route path="alertas" element={<Alertas />} />
          <Route path="mentorias" element={<Mentorias />} />
        </Route>
        <Route path="admin/colegio" element={<SoloRoles roles={DIRECCION}><AdminColegio /></SoloRoles>} />
        <Route path="admin/cursos" element={<SoloRoles roles={DIRECCION}><AdminCursos /></SoloRoles>} />
        <Route path="admin/aulas" element={<SoloRoles roles={DIRECCION}><AdminAulas /></SoloRoles>} />
        <Route path="admin/personal" element={<SoloRoles roles={DIRECCION}><AdminPersonal /></SoloRoles>} />
        <Route path="admin/familias" element={<SoloRoles roles={DIRECCION}><AdminFamilias /></SoloRoles>} />
        <Route path="admin/correcciones" element={<SoloRoles roles={SEGUIMIENTO}><Correcciones /></SoloRoles>} />
        <Route path="admin/cambio-de-anio" element={<SoloRoles roles={DIRECCION}><CambioAnio /></SoloRoles>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
