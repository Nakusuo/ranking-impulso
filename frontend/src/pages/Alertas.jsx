import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Boton, CajaError, Campo, Cargando, Filtros, Modal, nombreMes, useApi, useAviso } from '../components/ui.jsx';

const TIPO = {
  BAJO_13: 'Entró a la Zona Impulso',
  BAJA_FUERTE: 'Bajó su promedio',
  FALTAS: 'Faltas',
};
const fechaDe = (iso) => new Date(iso).toLocaleDateString('es-PE', { timeZone: 'America/Lima', day: 'numeric', month: 'long' });

// Pestaña del aula: alertas tempranas del mes (HU-30). Se calculan con las notas que ya hay, para actuar a tiempo.
export default function Alertas() {
  const { aula, periodo, soloLectura } = useOutletContext();
  const { recargarSesion } = useAuth();
  const [filtro, setFiltro] = useState('PENDIENTES');
  const [atender, setAtender] = useState(null);
  const [comentario, setComentario] = useState('');
  const [guardando, setGuardando] = useState(null);
  const avisar = useAviso();
  const { datos, error, cargando, recargar } = useApi(`/aulas/${aula.id}/alertas?periodo=${periodo.id}`);

  if (cargando && !datos) return <Cargando texto="Revisando alertas" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { alertas, periodoAnterior } = datos;
  const pendientes = alertas.filter((a) => !a.atendida);
  const lista = filtro === 'PENDIENTES' ? pendientes : alertas;

  const guardar = async (a, atendida, texto = null) => {
    setGuardando(`${a.estudianteId}-${a.tipo}`);
    try {
      await api(`/aulas/${aula.id}/alertas`, {
        method: 'PUT',
        body: { estudianteId: a.estudianteId, periodoId: periodo.id, tipo: a.tipo, atendida, comentario: texto },
      });
      avisar(atendida ? 'Alerta marcada como atendida' : 'Alerta abierta otra vez');
      setAtender(null);
      setComentario('');
      recargar();
      recargarSesion();
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setGuardando(null);
    }
  };

  return (
    <div className="space-y-5">
      <section className="tarjeta flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="max-w-2xl">
          <h2 className="font-bold">Alertas tempranas de {nombreMes(periodo)}</h2>
          <p className="mt-1 text-sm text-texto-suave">
            Avisos para actuar antes del cierre del mes: quién pasó a 13 o menos{periodoAnterior ? ` respecto a ${nombreMes(periodoAnterior).split(' ')[0]}` : ''},
            quién bajó 2 puntos o más y quién acumula 3 faltas o tiene menos de 85 % de asistencia. Se revisan con las notas que ya
            hay en el mes.
          </p>
        </div>
        <Filtros
          etiqueta="Qué alertas mostrar"
          valor={filtro}
          alCambiar={setFiltro}
          opciones={[
            { valor: 'PENDIENTES', texto: `Por atender (${pendientes.length})` },
            { valor: 'TODAS', texto: `Todas (${alertas.length})` },
          ]}
        />
      </section>

      {lista.length === 0 && (
        <p className="text-sm text-texto-suave">{filtro === 'PENDIENTES' ? 'No hay alertas por atender.' : 'No hay alertas este mes.'}</p>
      )}
      <ul className="grid gap-3 md:grid-cols-2">
        {lista.map((a) => (
          <li key={`${a.estudianteId}-${a.tipo}`} className={`tarjeta flex flex-col p-5 ${a.atendida ? '' : 'ring-2 ring-peligro/25'}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="font-bold">{a.estudiante}</p>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${a.atendida ? 'bg-superficie-2' : 'bg-peligro-suave text-peligro'}`}>
                {TIPO[a.tipo]}
              </span>
            </div>
            <p className="mt-1 text-sm">{a.texto}.</p>
            {a.atendida && (
              <p className="mt-2 text-xs text-texto-suave">
                Atendida por {a.atendida.por} el {fechaDe(a.atendida.en)}
                {a.atendida.comentario ? `: ${a.atendida.comentario}` : '.'}
              </p>
            )}
            {!soloLectura && (
              <div className="mt-auto flex justify-end pt-3">
                {a.atendida ? (
                  <Boton variante="fantasma" cargando={guardando === `${a.estudianteId}-${a.tipo}`} onClick={() => guardar(a, false)}>
                    Abrir otra vez
                  </Boton>
                ) : (
                  <Boton variante="secundario" onClick={() => setAtender(a)}>
                    Marcar como atendida
                  </Boton>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>

      <Modal abierto={!!atender} alCerrar={() => setAtender(null)} titulo="Marcar como atendida">
        {atender && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              guardar(atender, true, comentario.trim() || null);
            }}
            className="space-y-4"
          >
            <p className="text-sm text-texto-suave">
              {atender.estudiante}: {atender.texto}.
            </p>
            <Campo id="comentario" etiqueta="Qué se hizo (opcional)" maxLength={255} placeholder="Por ejemplo: conversé con la familia" value={comentario} onChange={(e) => setComentario(e.target.value)} />
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Boton type="button" onClick={() => setAtender(null)}>
                Cancelar
              </Boton>
              <Boton type="submit" variante="primario" cargando={!!guardando}>
                Marcar como atendida
              </Boton>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
