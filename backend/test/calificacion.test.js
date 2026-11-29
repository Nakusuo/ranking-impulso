import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calificacionLiteral, promedioPorTipos, redondearNota, resumenAsistencia, semanaDelMes } from '../src/services/calificacion.js';

const PESOS = { 1: 40, 2: 20, 3: 15, 4: 25 }; // prueba semanal, tarea, exposición, examen

test('primero se promedia cada tipo y luego se combinan según su peso', () => {
  // Pruebas: (12 + 14) / 2 = 13 con peso 40; examen: 18 con peso 25 → (13*40 + 18*25) / 65 = 14,92
  const notas = [
    { nota: 12, tipoId: 1 },
    { nota: 14, tipoId: 1 },
    { nota: 18, tipoId: 4 },
  ];
  assert.equal(promedioPorTipos(notas, PESOS), 14.92);
});

test('muchas pruebas no pesan más que un examen por ser más', () => {
  // 4 pruebas de 10 y un examen de 20: si se promediara todo junto daría 12; por tipos da (10*40 + 20*25) / 65
  const notas = [10, 10, 10, 10].map((nota) => ({ nota, tipoId: 1 })).concat({ nota: 20, tipoId: 4 });
  assert.equal(promedioPorTipos(notas, PESOS), 13.85);
});

test('un solo tipo da el promedio simple y sin notas no hay promedio', () => {
  assert.equal(promedioPorTipos([{ nota: 15, tipoId: 2 }, { nota: 16, tipoId: 2 }], PESOS), 15.5);
  assert.equal(promedioPorTipos([], PESOS), null);
  assert.equal(promedioPorTipos([{ nota: null, tipoId: 1 }], PESOS), null);
});

test('la libreta redondea al entero (.5 sube) y convierte a AD, A, B o C', () => {
  assert.equal(redondearNota(13.5), 14);
  assert.equal(redondearNota(13.49), 13);
  assert.equal(calificacionLiteral(17.5), 'AD');
  assert.equal(calificacionLiteral(17.49), 'A');
  assert.equal(calificacionLiteral(14), 'A');
  assert.equal(calificacionLiteral(10.5), 'B');
  assert.equal(calificacionLiteral(10.4), 'C');
  assert.equal(calificacionLiteral(null), null);
});

test('asistencia: la falta justificada cuenta como asistencia, la tardanza baja la puntualidad', () => {
  const r = resumenAsistencia(['PRESENTE', 'PRESENTE', 'TARDE', 'FALTA', 'JUSTIFICADA']);
  assert.deepEqual(r, { dias: 5, presentes: 2, tardes: 1, faltas: 1, justificadas: 1, asistenciaPct: 80, puntualidadPct: 67 });
  assert.equal(resumenAsistencia([]).asistenciaPct, null);
  assert.equal(resumenAsistencia(['FALTA']).puntualidadPct, null);
});

test('semana del mes según la fecha', () => {
  assert.equal(semanaDelMes('2026-11-01'), 1);
  assert.equal(semanaDelMes('2026-11-07'), 1);
  assert.equal(semanaDelMes('2026-11-08'), 2);
  assert.equal(semanaDelMes('2026-11-30'), 5);
});
