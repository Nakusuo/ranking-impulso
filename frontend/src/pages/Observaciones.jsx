import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Boton, CajaError, Cargando, Filtros, useApi, useAviso } from '../components/ui.jsx';
import { TIPO_OBSERVACION } from '../components/secciones.js';

const fechaDe = (iso) => new Date(iso).toLocaleDateString('es-PE', { timeZone: 'America/Lima', day: 'numeric', month: 'long' });
const CLASE_TIPO = {
  ACADEMICA: 'bg-acento-suave text-acento-suave-texto',
  CONDUCTA: 'bg-rosa text-texto',
  POSITIVA: 'bg-acento text-acento-texto',
};

// Pestaña del aula: lo que los profesores escribieron sobre los estudiantes, para el tutor.
export default function Observaciones() {
  const { aula } = useOutletContext();
  const [filtro, setFiltro] = useState('TODAS');
  const [marcando, setMarcando] = useState(null);
  const avisar = useAviso();
  const { recargarSesion } = useAuth();
  const { datos, error, cargando, recargar } = useApi(`/aulas/${aula.id}/observaciones`);

  if (cargando && !datos) return <Cargando texto="Cargando observaciones" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { esTutor, observaciones } = datos;
  const sinLeer = observaciones.filter((o) => !o.leidaEn).length;
  const lista = filtro === 'SIN_LEER' ? observaciones.filter((o) => !o.leidaEn) : observaciones;

  const marcar = async (o) => {
    setMarcando(o.id);
    try {
      await api(`/observaciones/${o.id}/leida`, { method: 'PUT', body: { leida: !o.leidaEn } });
      recargar();
      recargarSesion();
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setMarcando(null);
    }
  };

  return (
    <div className="space-y-5">
      <section className="tarjeta flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="max-w-2xl">
          <h2 className="font-bold">Observaciones de los profesores</h2>
          <p className="mt-1 text-sm text-texto-suave">
            Lo que los profesores del aula anotan sobre un estudiante para que la tutoría lo sepa. La familia no las ve.
            {esTutor && ' Márcalas como leídas cuando las revises.'}
          </p>
        </div>
        <Filtros
          etiqueta="Qué observaciones mostrar"
          valor={filtro}
          alCambiar={setFiltro}
          opciones={[
            { valor: 'TODAS', texto: `Todas (${observaciones.length})` },
            { valor: 'SIN_LEER', texto: `Sin leer (${sinLeer})` },
          ]}
        />
      </section>

      {lista.length === 0 && (
        <p className="text-sm text-texto-suave">{filtro === 'SIN_LEER' ? 'No hay observaciones sin leer.' : 'Todavía no hay observaciones.'}</p>
      )}
      <ul className="space-y-3">
        {lista.map((o) => (
          <li key={o.id} className={`tarjeta p-5 ${o.leidaEn ? '' : 'ring-2 ring-acento/30'}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-bold">{o.estudiante}</p>
                <p className="text-sm text-texto-suave">
                  {o.autor}
                  {o.curso ? `, ${o.curso}` : ''}, {fechaDe(o.creadoEn)}
                </p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${CLASE_TIPO[o.tipo]}`}>{TIPO_OBSERVACION[o.tipo]}</span>
            </div>
            <p className="mt-3 whitespace-pre-line text-sm">{o.texto}</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-texto-suave">{o.leidaEn ? `Leída el ${fechaDe(o.leidaEn)}` : 'Sin leer'}</p>
              {esTutor && (
                <Boton variante={o.leidaEn ? 'fantasma' : 'secundario'} cargando={marcando === o.id} onClick={() => marcar(o)}>
                  {o.leidaEn ? 'Marcar sin leer' : 'Marcar como leída'}
                </Boton>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
