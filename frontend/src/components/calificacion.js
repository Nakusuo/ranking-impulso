// Mismas reglas que backend/src/services/calificacion.js, para recalcular al instante mientras se escriben notas.
import { MESES } from './ui.jsx';

/** Promedio por tipos: primero cada tipo, luego se combinan según su peso. */
export function promedioPorTipos(notas, pesos) {
  const porTipo = new Map();
  for (const { nota, tipoId } of notas) {
    if (nota == null) continue;
    const acc = porTipo.get(tipoId) ?? { suma: 0, n: 0 };
    acc.suma += nota;
    acc.n += 1;
    porTipo.set(tipoId, acc);
  }
  let suma = 0;
  let pesoTotal = 0;
  for (const [tipoId, { suma: s, n }] of porTipo) {
    const peso = pesos[tipoId] ?? 1;
    suma += (s / n) * peso;
    pesoTotal += peso;
  }
  return pesoTotal ? Math.round((suma / pesoTotal) * 100) / 100 : null;
}

export const ESCALA_LITERAL = [
  { letra: 'AD', desde: 18, nombre: 'Logro destacado' },
  { letra: 'A', desde: 14, nombre: 'Logro esperado' },
  { letra: 'B', desde: 11, nombre: 'En proceso' },
  { letra: 'C', desde: 0, nombre: 'En inicio' },
];

export const redondearNota = (n) => (n == null ? null : Math.floor(n + 0.5));
export const calificacionLiteral = (promedio) =>
  promedio == null ? null : ESCALA_LITERAL.find((e) => redondearNota(promedio) >= e.desde).letra;

/** Estilo de la letra: C en rojo (siempre va la letra escrita, el color solo refuerza). */
export const claseLiteral = (letra) =>
  letra === 'C' ? 'bg-peligro-suave text-peligro' : letra === 'AD' ? 'bg-acento text-acento-texto' : 'bg-acento-suave text-acento-suave-texto';

const NOMBRE_TRAMO = { BIMESTRE: 'Bimestre', TRIMESTRE: 'Trimestre' };
export const nombreTramo = (t) => `${NOMBRE_TRAMO[t.tipo] ?? 'Tramo'} ${t.numero}`;
const mes = (m) => MESES[m - 1];
export const mesesTramo = (t) => (t.mesInicio === t.mesFin ? mes(t.mesInicio) : `${mes(t.mesInicio)} a ${mes(t.mesFin)}`);

/** Días de asistencia diaria desde los que se usan para el mes (igual que en la API). */
export const DIAS_MINIMOS_ASISTENCIA = 5;
