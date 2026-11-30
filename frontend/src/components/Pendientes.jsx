import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { Boton, useApi, useAviso } from './ui.jsx';
import { IconoAlerta, IconoListo } from './Iconos.jsx';

/**
 * Lo que la persona tiene por hacer (HU-32): una lista corta con un enlace para resolver cada cosa.
 * Lo urgente va primero y lleva un icono de aviso (además del texto).
 */
export default function Pendientes({ titulo = 'Por hacer' }) {
  const { datos, error, recargar } = useApi('/pendientes');
  const [cerrando, setCerrando] = useState(false);
  const avisar = useAviso();
  if (error || !datos) return null; // los pendientes son una ayuda: si fallan, el resto del inicio sigue

  const cerrarMeses = async () => {
    setCerrando(true);
    try {
      const r = await api('/direccion/cierre-mensual', { method: 'POST' });
      avisar(r.cerrados ? `Listo: se guardó el ranking de ${r.cerrados} aulas` : 'No había meses por cerrar');
      recargar();
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setCerrando(false);
    }
  };

  const { pendientes } = datos;
  return (
    <section aria-labelledby="titulo-pendientes" className="tarjeta p-5 sm:p-6">
      <h2 id="titulo-pendientes" className="font-bold">
        {titulo}
      </h2>
      {pendientes.length === 0 ? (
        <p className="mt-2 flex items-center gap-2 text-sm text-texto-suave">
          <IconoListo className="size-5 text-acento" />
          No tienes pendientes. Todo está al día.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-borde/70">
          {pendientes.map((p) => (
            <li key={p.clave} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
              <p className="flex min-w-0 flex-1 items-start gap-2.5 text-sm">
                {p.urgente ? (
                  <IconoAlerta className="mt-0.5 size-5 shrink-0 text-peligro" />
                ) : (
                  <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-texto-suave mx-[7px]" />
                )}
                <span className={p.urgente ? 'font-semibold' : ''}>
                  {p.urgente && <span className="sr-only">Urgente: </span>}
                  {p.texto}
                </span>
              </p>
              {p.enlace ? (
                <Link to={p.enlace} className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-acento hover:bg-superficie-2">
                  {p.boton ?? 'Resolver'}
                </Link>
              ) : p.accion === 'CERRAR_MESES' ? (
                <Boton variante="primario" cargando={cerrando} onClick={cerrarMeses}>
                  Cerrar ahora
                </Boton>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
