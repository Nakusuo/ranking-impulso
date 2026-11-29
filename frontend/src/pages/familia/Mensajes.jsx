import { useState } from 'react';
import { api } from '../../api.js';
import { Cabecera, CajaError, Cargando, nombreNivel, useApi } from '../../components/ui.jsx';

const fecha = (iso) => new Date(iso).toLocaleString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

/** Mensajes del colegio para la familia. Al abrir uno se marca como leído (el tutor lo ve). */
export default function MensajesFamilia() {
  const { datos, error, cargando, recargar } = useApi('/familia/mensajes');
  const [leidos, setLeidos] = useState(new Set());

  if (cargando && !datos) return <Cargando texto="Cargando mensajes" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const marcar = (m) => {
    if (m.leido || leidos.has(m.id)) return;
    setLeidos((p) => new Set(p).add(m.id));
    api(`/familia/mensajes/${m.id}/leido`, { method: 'POST' }).catch(() => {});
  };

  return (
    <div className="space-y-6">
      <Cabecera titulo="Mensajes" descripcion="Avisos del tutor(a) y de la dirección para tu familia o para toda el aula de tus hijos." />
      {datos.length === 0 ? (
        <p className="tarjeta px-6 py-10 text-center text-sm text-texto-suave">Todavía no hay mensajes.</p>
      ) : (
        <ul className="space-y-3">
          {datos.map((m) => {
            const nuevo = !m.leido && !leidos.has(m.id);
            return (
              <li key={m.id}>
                <details className="tarjeta group p-5" onToggle={(e) => e.currentTarget.open && marcar(m)}>
                  <summary className="flex cursor-pointer list-none flex-wrap items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 font-bold">
                        {nuevo && <span className="size-2.5 shrink-0 rounded-full bg-rosa" aria-hidden />}
                        {m.asunto}
                        {nuevo && <span className="sr-only">(sin leer)</span>}
                      </span>
                      <span className="block text-sm text-texto-suave">
                        {m.autor ?? 'Colegio'}, {m.paraHijo ? `para la familia de ${m.paraHijo}` : `para toda el aula ${m.aula} de ${nombreNivel(m.nivel).toLowerCase()}`}
                      </span>
                    </span>
                    <span className="text-xs text-texto-suave">{fecha(m.creadoEn)}</span>
                  </summary>
                  <p className="mt-4 whitespace-pre-line border-t border-borde pt-4 text-sm leading-relaxed">{m.cuerpo}</p>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
