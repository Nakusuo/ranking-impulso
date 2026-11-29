import { useState } from 'react';
import { api } from '../../api.js';
import { Boton, Cabecera, CajaError, Cargando, Filtros, Modal, fechaCorta, nombreNivel, useApi, useAviso } from '../../components/ui.jsx';

const ESTADOS = [
  { valor: 'PENDIENTE', texto: 'Por decidir' },
  { valor: 'APROBADA', texto: 'Aprobadas' },
  { valor: 'RECHAZADA', texto: 'Rechazadas' },
];
const notaTexto = (n) => (n == null ? 'sin nota' : n);
const fechaHora = (iso) => new Date(iso).toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function Decidir({ correccion, estado, alListo, alCerrar }) {
  const [comentario, setComentario] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);
  const avisar = useAviso();
  const aprobar = estado === 'APROBADA';

  const enviar = async () => {
    setGuardando(true);
    setError(null);
    try {
      await api(`/admin/correcciones/${correccion.id}`, { method: 'PUT', body: { estado, comentario } });
      avisar(aprobar ? 'Corrección aprobada: la nota ya cambió' : 'Corrección rechazada');
      alListo();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm">
        {aprobar
          ? `La nota de ${correccion.estudiante} en ${correccion.curso} pasará de ${notaTexto(correccion.notaAnterior)} a ${notaTexto(correccion.notaNueva)}.`
          : `La nota de ${correccion.estudiante} en ${correccion.curso} se queda en ${notaTexto(correccion.notaAnterior)}.`}
      </p>
      {error && <p role="alert" className="rounded-lg bg-peligro-suave px-3 py-2 text-sm text-peligro">{error}</p>}
      <div>
        <label htmlFor="comentario" className="mb-1 block text-sm font-medium">
          Comentario para el profesor (opcional)
        </label>
        <textarea
          id="comentario"
          rows={2}
          maxLength={255}
          value={comentario}
          onChange={(e) => setComentario(e.target.value)}
          className="block w-full rounded-xl border border-borde bg-superficie px-3.5 py-2.5 text-base"
        />
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Boton onClick={alCerrar}>Cancelar</Boton>
        <Boton variante={aprobar ? 'primario' : 'peligro'} cargando={guardando} onClick={enviar}>
          {aprobar ? 'Aprobar y cambiar la nota' : 'Rechazar'}
        </Boton>
      </div>
    </div>
  );
}

export default function Correcciones() {
  const [estado, setEstado] = useState('PENDIENTE');
  const { datos, error, cargando, recargar } = useApi(`/admin/correcciones?estado=${estado}`);
  const [decidiendo, setDecidiendo] = useState(null); // { correccion, estado }

  return (
    <div className="space-y-6">
      <Cabecera
        titulo="Correcciones de notas"
        descripcion="Cuando un bimestre está cerrado, el profesor no cambia notas directamente: pide la corrección y tú la apruebas o rechazas. Todo queda registrado."
      />
      <Filtros etiqueta="Estado" valor={estado} alCambiar={setEstado} opciones={ESTADOS} />

      {cargando && !datos ? (
        <Cargando texto="Cargando pedidos" />
      ) : error ? (
        <CajaError error={error} alReintentar={recargar} />
      ) : datos.length === 0 ? (
        <p className="tarjeta px-6 py-10 text-center text-sm text-texto-suave">
          {estado === 'PENDIENTE' ? 'No hay pedidos por decidir.' : 'Todavía no hay pedidos en esta lista.'}
        </p>
      ) : (
        <ul className="space-y-3">
          {datos.map((c) => (
            <li key={c.id} className="tarjeta flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <p className="font-semibold">
                  {c.estudiante}, aula {c.aula} {nombreNivel(c.nivel).toLowerCase()}
                </p>
                <p className="text-sm text-texto-suave">
                  {c.curso}: {c.tipo} del {fechaCorta(c.fecha)}, {c.tema}
                </p>
                <p className="mt-2 text-sm">
                  Nota <span className="font-bold tabular-nums">{notaTexto(c.notaAnterior)}</span> a{' '}
                  <span className="font-bold tabular-nums text-acento">{notaTexto(c.notaNueva)}</span>. Motivo: {c.motivo}
                </p>
                <p className="mt-1 text-xs text-texto-suave">
                  Pedido por {c.solicitadaPor} el {fechaHora(c.solicitadaEn)}
                  {c.decididaPor && `. ${c.estado === 'APROBADA' ? 'Aprobado' : 'Rechazado'} por ${c.decididaPor} el ${fechaHora(c.decididaEn)}`}
                  {c.comentario && `: ${c.comentario}`}
                </p>
              </div>
              {c.estado === 'PENDIENTE' && (
                <div className="flex shrink-0 gap-2">
                  <Boton variante="fantasma" className="!text-peligro" onClick={() => setDecidiendo({ correccion: c, estado: 'RECHAZADA' })}>
                    Rechazar
                  </Boton>
                  <Boton variante="primario" onClick={() => setDecidiendo({ correccion: c, estado: 'APROBADA' })}>
                    Aprobar
                  </Boton>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <Modal
        abierto={!!decidiendo}
        alCerrar={() => setDecidiendo(null)}
        titulo={decidiendo?.estado === 'APROBADA' ? 'Aprobar corrección' : 'Rechazar corrección'}
      >
        {decidiendo && (
          <Decidir
            correccion={decidiendo.correccion}
            estado={decidiendo.estado}
            alCerrar={() => setDecidiendo(null)}
            alListo={() => {
              setDecidiendo(null);
              recargar();
            }}
          />
        )}
      </Modal>
    </div>
  );
}
