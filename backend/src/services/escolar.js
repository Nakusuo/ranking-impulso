// Reglas del año escolar: bimestres o trimestres y paso de grado.
// Funciones puras: no tocan la base de datos, así se pueden probar solas.

export const TRAMOS_POR_TIPO = { BIMESTRE: 4, TRIMESTRE: 3 };
export const ULTIMO_GRADO = { PRIMARIA: 6, SECUNDARIA: 5 };

/**
 * Reparte los meses del año en bimestres o trimestres lo más parejo posible.
 * Si sobran meses, los primeros tramos llevan uno más. Ej.: marzo a noviembre en bimestres
 * → mar-may, jun-jul, ago-set, oct-nov.
 */
export function dividirEnTramos(mesInicio, mesFin, tipo) {
  const cantidad = TRAMOS_POR_TIPO[tipo];
  if (!cantidad) throw new Error(`Tipo de tramo desconocido: ${tipo}`);
  const meses = mesFin - mesInicio + 1;
  if (meses < cantidad) throw new Error(`El año necesita al menos ${cantidad} meses para dividirse en ${tipo.toLowerCase()}s`);
  const base = Math.floor(meses / cantidad);
  const sobran = meses % cantidad;
  const tramos = [];
  let mes = mesInicio;
  for (let i = 0; i < cantidad; i++) {
    const largo = base + (i < sobran ? 1 : 0);
    tramos.push({ numero: i + 1, mesInicio: mes, mesFin: mes + largo - 1 });
    mes += largo;
  }
  return tramos;
}

/**
 * Revisa que los tramos cubran todos los meses del año, en orden y sin huecos ni cruces.
 * Devuelve el mensaje del problema o null si están bien.
 */
export function validarTramos(tramos, mesInicio, mesFin) {
  const orden = [...tramos].sort((a, b) => a.numero - b.numero);
  let esperado = mesInicio;
  for (const t of orden) {
    if (t.mesFin < t.mesInicio) return `El tramo ${t.numero} termina antes de empezar`;
    if (t.mesInicio !== esperado) {
      return t.mesInicio > esperado
        ? `Hay meses sin tramo antes del tramo ${t.numero}`
        : `El tramo ${t.numero} se cruza con el anterior`;
    }
    esperado = t.mesFin + 1;
  }
  if (esperado !== mesFin + 1) return 'Los tramos no cubren hasta el último mes del año';
  return null;
}

/** Grado que sigue: 6.° de primaria pasa a 1.° de secundaria; 5.° de secundaria egresa (null). */
export function siguienteGrado(nivel, grado) {
  if (grado < ULTIMO_GRADO[nivel]) return { nivel, grado: grado + 1 };
  if (nivel === 'PRIMARIA') return { nivel: 'SECUNDARIA', grado: 1 };
  return null;
}

/** Resultado que se propone por defecto al cerrar el año. */
export const resultadoPorDefecto = (nivel, grado) => (siguienteGrado(nivel, grado) ? 'PROMOVIDO' : 'EGRESADO');

/**
 * Aula del año nuevo a la que pasaría un estudiante.
 * Se prefiere la misma sección (3.° B → 4.° B); si no existe, la primera sección del grado.
 * @param {{nivel:string, grado:number, seccion:string}} aulaActual
 * @param {'PROMOVIDO'|'REPITE'|'RETIRADO'|'EGRESADO'} resultado
 * @param {Array<{id:number, nivel:string, grado:number, seccion:string}>} aulasNuevas
 * @returns {number|null} id del aula destino, o null si no sigue o no hay aula
 */
export function aulaDestino(aulaActual, resultado, aulasNuevas) {
  let destino;
  if (resultado === 'PROMOVIDO') destino = siguienteGrado(aulaActual.nivel, aulaActual.grado);
  else if (resultado === 'REPITE') destino = { nivel: aulaActual.nivel, grado: aulaActual.grado };
  else return null;
  if (!destino) return null;
  const delGrado = aulasNuevas
    .filter((a) => a.nivel === destino.nivel && a.grado === destino.grado)
    .sort((a, b) => a.seccion.localeCompare(b.seccion, 'es'));
  return (delGrado.find((a) => a.seccion === aulaActual.seccion) ?? delGrado[0])?.id ?? null;
}
