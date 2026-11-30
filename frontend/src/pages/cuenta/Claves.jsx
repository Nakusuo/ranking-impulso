import { useState } from 'react';
import { api } from '../../api.js';
import Credenciales from '../../components/Credenciales.jsx';
import { Boton, CajaError, Cabecera, Cargando, Confirmar, Modal, useApi, useAviso } from '../../components/ui.jsx';
import { NOMBRE_ROL } from '../../components/secciones.js';

const fechaDe = (iso) => new Date(iso).toLocaleString('es-PE', { timeZone: 'America/Lima', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });

/** Pedidos de contraseña nueva: se crea una temporal y se entrega en persona (HU-34). */
export default function Claves() {
  const { datos, error, cargando, recargar } = useApi('/solicitudes-clave');
  const [credenciales, setCredenciales] = useState(null);
  const [descartar, setDescartar] = useState(null);
  const [ocupado, setOcupado] = useState(null);
  const avisar = useAviso();

  if (cargando && !datos) return <Cargando texto="Cargando pedidos" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const atender = async (s) => {
    setOcupado(s.id);
    try {
      const r = await api(`/solicitudes-clave/${s.id}/atender`, { method: 'POST' });
      setCredenciales([r]);
      recargar();
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setOcupado(null);
    }
  };
  const confirmarDescarte = async () => {
    setOcupado(descartar.id);
    try {
      await api(`/solicitudes-clave/${descartar.id}/descartar`, { method: 'POST' });
      avisar('Pedido descartado');
      setDescartar(null);
      recargar();
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setOcupado(null);
    }
  };

  return (
    <div className="space-y-6">
      <Cabecera
        titulo="Pedidos de contraseña"
        descripcion="Personas que olvidaron su contraseña. Antes de crear una temporal, confirma en persona (o por la agenda) que fue quien la pidió. Al entrar deberá cambiarla."
      />
      {datos.length === 0 ? (
        <p className="text-texto-suave">No hay pedidos pendientes.</p>
      ) : (
        <ul className="space-y-3">
          {datos.map((s) => (
            <li key={s.id} className="tarjeta flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <p className="font-bold">{s.nombre}</p>
                <p className="text-sm text-texto-suave">
                  {NOMBRE_ROL[s.rol]}
                  {s.aulas.length > 0 && `, ${s.aulas.map((a) => a.aula).join(' y ')}`}. Entra con {s.email ?? `DNI ${s.dni}`}.
                </p>
                <p className="text-xs text-texto-suave">Lo pidió el {fechaDe(s.creadaEn)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Boton variante="fantasma" onClick={() => setDescartar(s)}>
                  Descartar
                </Boton>
                <Boton variante="primario" cargando={ocupado === s.id} onClick={() => atender(s)}>
                  Crear contraseña temporal
                </Boton>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal abierto={!!credenciales} alCerrar={() => setCredenciales(null)} titulo="Contraseña temporal" ancho="max-w-2xl">
        {credenciales && <Credenciales cuentas={credenciales} nombreArchivo="contrasena-temporal.csv" alCerrar={() => setCredenciales(null)} />}
      </Modal>
      <Confirmar
        abierto={!!descartar}
        titulo="Descartar pedido"
        mensaje={descartar ? `La contraseña de ${descartar.nombre} no cambiará. Úsalo si no fue esa persona quien lo pidió.` : ''}
        textoConfirmar="Descartar"
        cargando={ocupado === descartar?.id}
        alConfirmar={confirmarDescarte}
        alCerrar={() => setDescartar(null)}
      />
    </div>
  );
}
