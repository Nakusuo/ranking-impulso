import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promedioPonderado, componentes, indice, calcularRanking } from '../src/services/indice.js';

const registroBase = {
  id: 1,
  asistencia_pct: 100,
  puntualidad_pct: 100,
  tareas_pct: 100,
  lectura_pct: 100,
  conv_participacion: 4,
  conv_respeto: 4,
  conv_equipo: 4,
};

test('los cursos priorizados pesan doble en el promedio', () => {
  // (20*2 + 11*1) / 3 = 17
  assert.equal(promedioPonderado([{ nota: 20, priorizado: true }, { nota: 11, priorizado: false }]), 17);
  assert.equal(promedioPonderado([]), null);
});

test('componentes en escala 0-100', () => {
  const c = componentes({ promedio: 20, promedioAnterior: null, registro: registroBase });
  assert.deepEqual(c, { R: 100, M: 50, H: 100, C: 100 });
  const peor = componentes({
    promedio: 0,
    promedioAnterior: 10,
    registro: { ...registroBase, asistencia_pct: 0, puntualidad_pct: 0, tareas_pct: 0, lectura_pct: 0, conv_participacion: 1, conv_respeto: 1, conv_equipo: 1 },
  });
  assert.deepEqual(peor, { R: 0, M: 0, H: 0, C: 0 });
});

test('la mejora suma 10 por cada punto de promedio y se limita a 100', () => {
  assert.equal(componentes({ promedio: 13, promedioAnterior: 9, registro: registroBase }).M, 90);
  assert.equal(componentes({ promedio: 18, promedioAnterior: 9, registro: registroBase }).M, 100);
});

test('pesos distintos para primaria y secundaria', () => {
  const comp = { R: 100, M: 0, H: 0, C: 0 };
  assert.equal(indice(comp, 'SECUNDARIA'), 40);
  assert.equal(indice(comp, 'PRIMARIA'), 35);
});

test('zonas: promedio ≤ 13 es Impulso aunque tenga índice alto; Top 5 entre los demás', () => {
  const alumno = (id, nota, notaAnterior) => ({
    id,
    nombres: `A${id}`,
    apellidos: `B${id}`,
    codigo: `C${id}`,
    registro: registroBase,
    notas: [{ nota, priorizado: false }],
    notasAnteriores: notaAnterior == null ? [] : [{ nota: notaAnterior, priorizado: false }],
  });
  const estudiantes = [
    alumno(1, 18), alumno(2, 17), alumno(3, 16), alumno(4, 15), alumno(5, 15),
    alumno(6, 14), alumno(7, 13, 8), // sube 5 puntos: mejora máxima, pero promedio 13 → Impulso
    alumno(8, 10),
    { ...alumno(9, 12), registro: null, notas: [] }, // sin registro este mes
  ];
  const r = calcularRanking(estudiantes, 'SECUNDARIA');

  assert.equal(r.ranking.length, 8);
  assert.equal(r.sinRegistro.length, 1);
  assert.equal(r.ranking.find((e) => e.id === 7).zona, 'IMPULSO');
  assert.equal(r.ranking.find((e) => e.id === 8).zona, 'IMPULSO');
  assert.deepEqual(r.top5.map((e) => e.id), [1, 2, 3, 4, 5]);
  assert.equal(r.ranking.find((e) => e.id === 6).zona, 'AVANCE');
  assert.deepEqual(r.resumen, { DESTACADA: 5, AVANCE: 1, IMPULSO: 2, sinRegistro: 1 });
  assert.deepEqual(r.topMejora.map((e) => e.id), [7]);
  // puestos consecutivos desde 1
  assert.deepEqual(r.ranking.map((e) => e.puesto), [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('insignia Superación al salir de la Zona Impulso', () => {
  const r = calcularRanking(
    [{ id: 1, nombres: 'A', apellidos: 'B', codigo: 'C', registro: registroBase, notas: [{ nota: 14 }], notasAnteriores: [{ nota: 12 }] }],
    'PRIMARIA',
  );
  assert.equal(r.ranking[0].superacion, true);
});
