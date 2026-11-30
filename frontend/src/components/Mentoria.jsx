import { fechaCorta } from './ui.jsx';

/**
 * Mentoría par en el portal (HU-33). Para la familia no se muestra el nombre del compañero.
 * @param {{ mentorias: Array, paraFamilia?: boolean, nombre?: string }} props
 */
export default function TarjetaMentoria({ mentorias, paraFamilia = false, nombre = '' }) {
  if (!mentorias?.length) return null;
  return (
    <section className="tarjeta p-6">
      <h2 className="font-bold">Mentoría par</h2>
      <ul className="mt-3 space-y-4">
        {mentorias.map((m, i) => (
          <li key={i} className="text-sm">
            <p className="font-semibold">
              {m.esMentor
                ? paraFamilia
                  ? `${nombre} es mentor(a) de un compañero del aula`
                  : `Eres mentor(a) de ${m.companero}`
                : paraFamilia
                  ? `Un compañero del Top 5 acompaña a ${nombre}`
                  : `${m.companero} te acompaña como mentor(a)`}
              {m.curso && <span className="font-normal text-texto-suave">, en {m.curso}</span>}
            </p>
            <p className="mt-1 text-texto-suave">{m.objetivo}.</p>
            <p className="mt-1 text-xs text-texto-suave">
              Desde el {fechaCorta(m.inicio)}. {m.sesiones} {m.sesiones === 1 ? 'sesión' : 'sesiones'}
              {m.ultimaSesion ? `, la última el ${fechaCorta(m.ultimaSesion)}` : ''}.
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
