import { Link, Navigate, Outlet, Route, Routes } from 'react-router';
import { RutaPrivada, useAuth } from './auth.jsx';
import { Boton } from './components/ui.jsx';
import Login from './pages/Login.jsx';
import Aulas from './pages/Aulas.jsx';
import AulaLayout from './pages/AulaLayout.jsx';
import Ranking from './pages/Ranking.jsx';
import Registros from './pages/Registros.jsx';
import Estudiantes from './pages/Estudiantes.jsx';

function Marco() {
  const { usuario, cerrarSesion } = useAuth();
  return (
    <div className="min-h-dvh">
      <header className="border-b border-borde bg-superficie">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 font-bold">
            <img src="/icono.svg" alt="" className="size-7" />
            <span>Ranking Impulso</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="hidden text-right text-sm leading-tight sm:block">
              <p className="font-semibold">{usuario.nombre}</p>
              <p className="text-texto-suave">{usuario.rol === 'DIRECTOR' ? 'Director(a)' : 'Tutor(a) de aula'}</p>
            </div>
            <Boton variante="secundario" onClick={cerrarSesion}>
              Cerrar sesión
            </Boton>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <RutaPrivada>
            <Marco />
          </RutaPrivada>
        }
      >
        <Route index element={<Aulas />} />
        <Route path="aulas/:aulaId" element={<AulaLayout />}>
          <Route index element={<Navigate to="ranking" replace />} />
          <Route path="ranking" element={<Ranking />} />
          <Route path="registro" element={<Registros />} />
          <Route path="estudiantes" element={<Estudiantes />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
