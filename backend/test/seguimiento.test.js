import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DIAS_SIN_EVALUAR,
  combinarAulas,
  diasEntre,
  diferenciasNotas,
  estadoRegistro,
  necesitaRefuerzo,
  reemplazoCompleto,
} from '../src/services/seguimiento.js';

test('la auditoría solo anota las notas que de verdad cambian', () => {
  const antes = new Map([
    [1, 14],
    [2, 10],
  ]);
  const cambios = diferenciasNotas(antes, [
    { estudianteId: 1, nota: 14 }, // igual: no se anota
    { estudianteId: 2, nota: 12 }, // cambió
    { estudianteId: 3, nota: 18 }, // nota nueva
    { estudianteId: 4, nota: null }, // no tenía y sigue sin nota
  ]);
  assert.deepEqual(cambios, [
    { estudianteId: 2, anterior: 10, nueva: 12 },
    { estudianteId: 3, anterior: null, nueva: 18 },
  ]);
});

test('quitar una nota queda anotado como nota nueva vacía', () => {
  assert.deepEqual(diferenciasNotas(new Map([[5, 9]]), [{ estudianteId: 5, nota: null }]), [
    { estudianteId: 5, anterior: 9, nueva: null },
  ]);
});

test('al reemplazar todas las notas, quien ya no aparece pierde la suya', () => {
  const antes = new Map([
    [1, 14],
    [2, 10],
  ]);
  const lista = reemplazoCompleto(antes, [{ estudianteId: 1, nota: 15 }]);
  assert.deepEqual(diferenciasNotas(antes, lista), [
    { estudianteId: 1, anterior: 14, nueva: 15 },
    { estudianteId: 2, anterior: 10, nueva: null },
  ]);
});

test('días entre fechas, incluso cambiando de mes', () => {
  assert.equal(diasEntre('2026-11-20', '2026-11-29'), 9);
  assert.equal(diasEntre('2026-10-27', '2026-11-29'), 33);
  assert.equal(diasEntre('2026-02-28', '2026-03-01'), 1);
});

test('un curso sin evaluación nueva por más de 10 días está atrasado', () => {
  const base = { hoy: '2026-11-29', estudiantes: 25, evaluaciones: [{ notas: 25 }] };
  assert.equal(estadoRegistro({ ...base, ultimaFecha: '2026-11-20' }).estado, 'AL_DIA');
  const atrasado = estadoRegistro({ ...base, ultimaFecha: '2026-11-13' });
  assert.equal(atrasado.estado, 'ATRASADO');
  assert.equal(atrasado.diasSinEvaluar, 16);
  assert.equal(estadoRegistro({ ...base, ultimaFecha: `2026-11-${29 - DIAS_SIN_EVALUAR}` }).estado, 'AL_DIA');
  assert.equal(estadoRegistro({ ...base, ultimaFecha: null }).estado, 'SIN_EVALUACIONES');
});

test('una evaluación con muchos estudiantes sin nota queda incompleta; un par de faltas no', () => {
  const base = { hoy: '2026-11-29', ultimaFecha: '2026-11-27', estudiantes: 25 };
  assert.equal(estadoRegistro({ ...base, evaluaciones: [{ notas: 23 }] }).estado, 'AL_DIA'); // 2 faltaron
  const r = estadoRegistro({ ...base, evaluaciones: [{ notas: 25 }, { notas: 12 }] });
  assert.equal(r.estado, 'INCOMPLETO');
  assert.equal(r.incompletas, 1);
});

test('reforzamiento: C es alto, 13 o menos es medio y una caída fuerte también avisa', () => {
  assert.deepEqual(necesitaRefuerzo({ promedio: 9.8 }), { nivel: 'ALTO', motivos: ['Promedio en inicio (C)'] });
  assert.equal(necesitaRefuerzo({ promedio: 10.5 }).nivel, 'MEDIO'); // se redondea a 11: ya es B
  assert.equal(necesitaRefuerzo({ promedio: 13 }).nivel, 'MEDIO');
  assert.equal(necesitaRefuerzo({ promedio: 15 }).nivel, null);
  const cayo = necesitaRefuerzo({ promedio: 15, anterior: 17.5 });
  assert.equal(cayo.nivel, 'MEDIO');
  assert.deepEqual(cayo.motivos, ['Bajó 2,5 puntos']);
  assert.deepEqual(necesitaRefuerzo({ promedio: 12, anterior: 15 }).motivos, ['Promedio de 13 o menos', 'Bajó 3 puntos']);
  assert.equal(necesitaRefuerzo({ promedio: null }).nivel, null);
});

test('el panel pondera el promedio por la cantidad de evaluados de cada aula', () => {
  const r = combinarAulas([
    { estudiantes: 30, evaluados: 30, promedio: 15, zonas: { DESTACADA: 5, AVANCE: 20, IMPULSO: 5 }, asistenciaPct: 90 },
    { estudiantes: 22, evaluados: 10, promedio: 12, zonas: { DESTACADA: 5, AVANCE: 2, IMPULSO: 3 }, asistenciaPct: 80 },
    { estudiantes: 20, evaluados: 0, promedio: null, zonas: { DESTACADA: 0, AVANCE: 0, IMPULSO: 0 }, asistenciaPct: null },
  ]);
  assert.equal(r.aulas, 3);
  assert.equal(r.estudiantes, 72);
  assert.equal(r.evaluados, 40);
  assert.equal(r.promedio, 14.25); // (15*30 + 12*10) / 40
  assert.deepEqual(r.zonas, { DESTACADA: 10, AVANCE: 22, IMPULSO: 8 });
  assert.equal(r.asistenciaPct, 88); // (90*30 + 80*10) / 40 = 87,5
  assert.equal(combinarAulas([]).promedio, null);
});
