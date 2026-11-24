import { useSearchParams } from 'react-router';
import { nombreMesTitulo, useApi } from '../../components/ui.jsx';

/** Datos del portal del estudiante para el mes elegido en la URL (?periodo=). */
export function useMiAvance() {
  const [params, setParams] = useSearchParams();
  const periodo = params.get('periodo');
  const consulta = useApi(`/mi-avance${periodo ? `?periodo=${periodo}` : ''}`);
  const elegirPeriodo = (id) => setParams({ periodo: String(id) }, { replace: true });
  return { ...consulta, elegirPeriodo };
}

export function SelectorMes({ periodos, periodo, alElegir }) {
  return (
    <label className="flex items-center gap-3 text-sm">
      <span className="font-semibold text-texto-suave">Mes</span>
      <select
        value={periodo.id}
        onChange={(e) => alElegir(e.target.value)}
        className="min-h-11 rounded-full border-0 bg-superficie pl-4 pr-10 text-base font-semibold shadow-tarjeta"
      >
        {periodos.map((p) => (
          <option key={p.id} value={p.id}>
            {nombreMesTitulo(p)}
          </option>
        ))}
      </select>
    </label>
  );
}

export const ESTILO_META = {
  EN_CURSO: 'bg-superficie-2 text-texto',
  LOGRADA: 'bg-acento-suave text-acento-suave-texto',
  NO_LOGRADA: 'bg-superficie-2 text-texto-suave',
};
