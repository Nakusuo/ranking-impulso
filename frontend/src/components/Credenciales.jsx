import { Boton } from './ui.jsx';
import { descargarCsv } from './archivos.js';

/**
 * Muestra los accesos recién creados (correo y contraseña temporal).
 * Las contraseñas no se guardan en ningún lado legible: solo se ven esta vez.
 * @param {Array<{nombre:string, email:string, password:string}>} cuentas
 */
export default function Credenciales({ cuentas, nombreArchivo = 'accesos.csv', alCerrar }) {
  const descargar = () =>
    descargarCsv(nombreArchivo, [['Nombre', 'Usuario', 'Contraseña temporal'], ...cuentas.map((c) => [c.nombre, c.email, c.password])]);

  return (
    <div className="space-y-4">
      <p className="rounded-xl bg-acento-suave px-4 py-3 text-sm text-acento-suave-texto">
        Anota o descarga estos accesos ahora: las contraseñas solo se muestran esta vez. Al entrar por primera vez, cada
        persona deberá cambiar la suya.
      </p>
      <div className="max-h-80 overflow-y-auto rounded-xl border border-borde">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-superficie text-left text-xs text-texto-suave">
            <tr className="border-b border-borde">
              <th scope="col" className="px-3 py-2 font-semibold">Nombre</th>
              <th scope="col" className="px-3 py-2 font-semibold">Usuario</th>
              <th scope="col" className="px-3 py-2 font-semibold">Contraseña</th>
            </tr>
          </thead>
          <tbody>
            {cuentas.map((c) => (
              <tr key={c.email} className="border-b border-borde/70 last:border-0">
                <td className="px-3 py-2 font-medium">{c.nombre}</td>
                <td className="break-all px-3 py-2 text-texto-suave">{c.email}</td>
                <td className="px-3 py-2 font-mono font-semibold">{c.password}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Boton onClick={alCerrar}>Listo</Boton>
        <Boton variante="primario" onClick={descargar}>
          Descargar en Excel (CSV)
        </Boton>
      </div>
    </div>
  );
}
