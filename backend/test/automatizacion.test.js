import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  alertasDelEstudiante,
  estadoMentoria,
  mesTerminado,
  mesesPorCerrar,
  problemaPassword,
  sugerirParejas,
} from '../src/services/automatizacion.js';

test('contraseña nueva: largo, letras y números, y nada fácil de adivinar', () => {
  assert.equal(problemaPassword('abc12'), 'Usa al menos 8 caracteres');
  assert.equal(problemaPassword('solamenteletras'), 'Combina letras y números');
  assert.equal(problemaPassword('1234567890'), 'Combina letras y números');
  assert.equal(problemaPassword('Impulso2026'), 'Es demasiado fácil de adivinar');
  assert.equal(problemaPassword('Lluvia2026', { actual: 'Lluvia2026' }), 'Debe ser distinta de la contraseña actual');
  assert.equal(problemaPassword('carmen.rojas99', { email: 'carmen.rojas@impulso.edu.pe' }), 'No uses tu correo en la contraseña');
  assert.equal(problemaPassword('clave40000261', { dni: '40000261' }), 'No uses tu DNI en la contraseña');
  assert.equal(problemaPassword('Rosario2026x', { nombre: 'Rosario Valverde' }), 'No uses tu nombre en la contraseña');
  assert.equal(problemaPassword('Cometa verde 7', { email: 'ana@impulso.edu.pe', nombre: 'Ana Torres' }), null);
});

test('un mes termina cuando empieza el siguiente', () => {
  assert.equal(mesTerminado({ anio: 2026, mes: 11 }, '2026-11-30'), false);
  assert.equal(mesTerminado({ anio: 2026, mes: 11 }, '2026-12-01'), true);
  assert.equal(mesTerminado({ anio: 2026, mes: 12 }, '2027-01-01'), true);
});

test('el cierre mensual solo toma meses terminados y las aulas que faltan, en orden', () => {
  const periodos = [
    { id: 9, anio: 2026, mes: 11 },
    { id: 7, anio: 2026, mes: 9 },
    { id: 8, anio: 2026, mes: 10 },
  ];
  const cerrados = new Set(['1-7', '2-7', '1-8']);
  assert.deepEqual(mesesPorCerrar(periodos, [1, 2], cerrados, '2026-11-29'), [{ periodo: periodos[2], aulaIds: [2] }]);
  const enDiciembre = mesesPorCerrar(periodos, [1, 2], cerrados, '2026-12-01');
  assert.deepEqual(enDiciembre.map((m) => [m.periodo.mes, m.aulaIds]), [
    [10, [2]],
    [11, [1, 2]],
  ]);
});

test('alerta cuando cruza la línea de 13, cuando baja fuerte y cuando falta mucho', () => {
  assert.deepEqual(alertasDelEstudiante({ promedio: 12.5, promedioAnterior: 14 }).map((a) => a.tipo), ['BAJO_13']);
  assert.match(alertasDelEstudiante({ promedio: 12.5, promedioAnterior: 14 })[0].texto, /de 14,0 a 12,5/);
  assert.deepEqual(alertasDelEstudiante({ promedio: 15, promedioAnterior: 17.2 }).map((a) => a.tipo), ['BAJA_FUERTE']);
  // Ya estaba en la Zona Impulso y bajó un poco: no es alerta nueva
  assert.deepEqual(alertasDelEstudiante({ promedio: 11.8, promedioAnterior: 12.5 }), []);
  assert.deepEqual(alertasDelEstudiante({ faltas: 3 }).map((a) => a.texto), ['3 faltas sin justificar este mes']);
  assert.deepEqual(alertasDelEstudiante({ faltas: 2, asistenciaPct: 60 }), []); // manda la asistencia diaria
  assert.deepEqual(alertasDelEstudiante({ asistenciaPct: 80 }).map((a) => a.tipo), ['FALTAS']);
  assert.deepEqual(alertasDelEstudiante({ promedio: 16 }), []); // primer mes, sin comparación
});

test('cada estudiante recibe al mentor que mejor va en su curso más bajo, máximo 2 por mentor', () => {
  const mentores = [
    { id: 1, notas: [{ cursoId: 10, curso: 'Matemática', nota: 19 }, { cursoId: 11, curso: 'Comunicación', nota: 15 }] },
    { id: 2, notas: [{ cursoId: 10, curso: 'Matemática', nota: 15 }, { cursoId: 11, curso: 'Comunicación', nota: 19 }] },
  ];
  const mentoreados = [
    { id: 7, promedio: 12, notas: [{ cursoId: 10, curso: 'Matemática', nota: 9 }, { cursoId: 11, curso: 'Comunicación', nota: 13 }] },
    { id: 8, promedio: 11, notas: [{ cursoId: 10, curso: 'Matemática', nota: 14 }, { cursoId: 11, curso: 'Comunicación', nota: 8 }] },
    { id: 9, promedio: 12.5, notas: [{ cursoId: 10, curso: 'Matemática', nota: 10 }] },
  ];
  const parejas = sugerirParejas(mentores, mentoreados);
  assert.deepEqual(
    parejas.map((p) => [p.mentoreadoId, p.mentorId, p.curso]),
    [
      [8, 2, 'Comunicación'], // el más bajo primero
      [7, 1, 'Matemática'],
      [9, 1, 'Matemática'],
    ],
  );
  // Si el mentor 1 ya acompaña a dos, el tercero queda con el 2
  const conCarga = sugerirParejas(mentores, mentoreados, new Map([[1, 2]]));
  assert.deepEqual(conCarga.map((p) => p.mentorId), [2, 2]);
});

test('una mentoría sin sesión en más de 10 días se marca para revisar', () => {
  assert.equal(estadoMentoria({ inicio: '2026-11-09', ultimaSesion: '2026-11-26', hoy: '2026-11-29' }), 'AL_DIA');
  assert.equal(estadoMentoria({ inicio: '2026-10-15', ultimaSesion: '2026-11-05', hoy: '2026-11-29' }), 'ATRASADA');
  assert.equal(estadoMentoria({ inicio: '2026-11-25', ultimaSesion: null, hoy: '2026-11-29' }), 'AL_DIA');
  assert.equal(estadoMentoria({ inicio: '2026-11-02', ultimaSesion: null, hoy: '2026-11-29' }), 'SIN_SESIONES');
});
