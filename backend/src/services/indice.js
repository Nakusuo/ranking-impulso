// Cálculo del Índice Impulso, ranking y zonas.
// Funciones puras: no tocan la base de datos, así se pueden probar solas.

export const PESOS = {
  SECUNDARIA: { R: 0.4, M: 0.3, H: 0.2, C: 0.1 },
  PRIMARIA: { R: 0.35, M: 0.3, H: 0.2, C: 0.15 },
};

export const UMBRAL_IMPULSO = 13; // promedio de 13 o menos → Zona Impulso
export const TAMANO_TOP = 5;

const redondear = (n, decimales = 1) => {
  const f = 10 ** decimales;
  return Math.round(n * f) / f;
};
const limitar = (n, min, max) => Math.min(max, Math.max(min, n));

/** Promedio de notas (0-20). Los cursos priorizados valen doble. */
export function promedioPonderado(notas) {
  if (!notas?.length) return null;
  let suma = 0;
  let pesos = 0;
  for (const { nota, priorizado } of notas) {
    const peso = priorizado ? 2 : 1;
    suma += nota * peso;
    pesos += peso;
  }
  return redondear(suma / pesos, 2);
}

/** Los cuatro componentes del índice, cada uno en escala 0-100. */
export function componentes({ promedio, promedioAnterior, registro }) {
  const R = (promedio / 20) * 100;
  const M =
    promedioAnterior == null ? 50 : limitar(50 + (promedio - promedioAnterior) * 10, 0, 100);
  const H =
    (registro.asistencia_pct +
      registro.puntualidad_pct +
      registro.tareas_pct +
      registro.lectura_pct) /
    4;
  const sumaConv = registro.conv_participacion + registro.conv_respeto + registro.conv_equipo;
  const C = ((sumaConv - 3) / 9) * 100;
  return { R: redondear(R), M: redondear(M), H: redondear(H), C: redondear(C) };
}

export function indice(comp, nivel) {
  const p = PESOS[nivel];
  if (!p) throw new Error(`Nivel desconocido: ${nivel}`);
  return redondear(p.R * comp.R + p.M * comp.M + p.H * comp.H + p.C * comp.C);
}

/**
 * Arma el ranking de un aula para un mes.
 * @param {Array} estudiantes cada uno con: id, nombres, apellidos, codigo,
 *   registro (o null), notas [{nota, priorizado}], notasAnteriores [{nota, priorizado}]
 * @param {'PRIMARIA'|'SECUNDARIA'} nivel
 */
export function calcularRanking(estudiantes, nivel) {
  const evaluados = [];
  const sinRegistro = [];

  for (const e of estudiantes) {
    const promedio = promedioPonderado(e.notas);
    if (!e.registro || promedio == null) {
      sinRegistro.push({ id: e.id, nombres: e.nombres, apellidos: e.apellidos, codigo: e.codigo });
      continue;
    }
    const promedioAnterior = promedioPonderado(e.notasAnteriores);
    const comp = componentes({ promedio, promedioAnterior, registro: e.registro });
    evaluados.push({
      id: e.id,
      nombres: e.nombres,
      apellidos: e.apellidos,
      codigo: e.codigo,
      registroId: e.registro.id,
      promedio,
      promedioAnterior,
      mejora: promedioAnterior == null ? null : redondear(promedio - promedioAnterior, 2),
      componentes: comp,
      indice: indice(comp, nivel),
    });
  }

  // Orden: mayor índice; si empatan, mayor promedio; luego por apellido.
  evaluados.sort(
    (a, b) =>
      b.indice - a.indice ||
      b.promedio - a.promedio ||
      a.apellidos.localeCompare(b.apellidos, 'es'),
  );

  let destacados = 0;
  for (const [i, e] of evaluados.entries()) {
    e.puesto = i + 1;
    if (e.promedio <= UMBRAL_IMPULSO) {
      e.zona = 'IMPULSO';
    } else if (destacados < TAMANO_TOP) {
      e.zona = 'DESTACADA';
      destacados++;
    } else {
      e.zona = 'AVANCE';
    }
    // Insignia "Superación": estaba en Zona Impulso el mes anterior y ya salió.
    e.superacion =
      e.promedioAnterior != null && e.promedioAnterior <= UMBRAL_IMPULSO && e.promedio > UMBRAL_IMPULSO;
  }

  const topMejora = evaluados
    .filter((e) => e.mejora != null && e.mejora > 0)
    .sort((a, b) => b.mejora - a.mejora || b.indice - a.indice)
    .slice(0, TAMANO_TOP)
    .map(({ id, nombres, apellidos, mejora, promedio, promedioAnterior, zona }) => ({
      id, nombres, apellidos, mejora, promedio, promedioAnterior, zona,
    }));

  const resumen = { DESTACADA: 0, AVANCE: 0, IMPULSO: 0, sinRegistro: sinRegistro.length };
  for (const e of evaluados) resumen[e.zona]++;

  return {
    nivel,
    pesos: PESOS[nivel],
    ranking: evaluados,
    top5: evaluados.filter((e) => e.zona === 'DESTACADA'),
    topMejora,
    resumen,
    sinRegistro,
  };
}
