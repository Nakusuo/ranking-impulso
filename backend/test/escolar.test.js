import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aulaDestino, dividirEnTramos, resultadoPorDefecto, siguienteGrado, validarTramos } from '../src/services/escolar.js';
import { correoEstudiante, generarPassword } from '../src/services/cuentas.js';

test('marzo a noviembre en bimestres: los primeros tramos llevan el mes que sobra', () => {
  assert.deepEqual(dividirEnTramos(3, 11, 'BIMESTRE'), [
    { numero: 1, mesInicio: 3, mesFin: 5 },
    { numero: 2, mesInicio: 6, mesFin: 7 },
    { numero: 3, mesInicio: 8, mesFin: 9 },
    { numero: 4, mesInicio: 10, mesFin: 11 },
  ]);
});

test('marzo a diciembre en trimestres', () => {
  assert.deepEqual(dividirEnTramos(3, 12, 'TRIMESTRE'), [
    { numero: 1, mesInicio: 3, mesFin: 6 },
    { numero: 2, mesInicio: 7, mesFin: 9 },
    { numero: 3, mesInicio: 10, mesFin: 12 },
  ]);
});

test('un año demasiado corto no se puede dividir', () => {
  assert.throws(() => dividirEnTramos(3, 5, 'BIMESTRE'), /al menos 4 meses/);
});

test('los tramos deben cubrir el año sin huecos ni cruces', () => {
  const bien = dividirEnTramos(3, 12, 'BIMESTRE');
  assert.equal(validarTramos(bien, 3, 12), null);
  const hueco = [{ numero: 1, mesInicio: 3, mesFin: 5 }, { numero: 2, mesInicio: 7, mesFin: 12 }];
  assert.match(validarTramos(hueco, 3, 12), /sin tramo/);
  const cruce = [{ numero: 1, mesInicio: 3, mesFin: 6 }, { numero: 2, mesInicio: 6, mesFin: 12 }];
  assert.match(validarTramos(cruce, 3, 12), /se cruza/);
  const corto = [{ numero: 1, mesInicio: 3, mesFin: 6 }, { numero: 2, mesInicio: 7, mesFin: 10 }];
  assert.match(validarTramos(corto, 3, 12), /último mes/);
});

test('paso de grado: 6.° de primaria va a 1.° de secundaria y 5.° de secundaria egresa', () => {
  assert.deepEqual(siguienteGrado('PRIMARIA', 3), { nivel: 'PRIMARIA', grado: 4 });
  assert.deepEqual(siguienteGrado('PRIMARIA', 6), { nivel: 'SECUNDARIA', grado: 1 });
  assert.equal(siguienteGrado('SECUNDARIA', 5), null);
  assert.equal(resultadoPorDefecto('SECUNDARIA', 5), 'EGRESADO');
  assert.equal(resultadoPorDefecto('SECUNDARIA', 4), 'PROMOVIDO');
});

test('el aula destino conserva la sección si existe', () => {
  const nuevas = [
    { id: 10, nivel: 'SECUNDARIA', grado: 4, seccion: 'A' },
    { id: 11, nivel: 'SECUNDARIA', grado: 4, seccion: 'B' },
    { id: 12, nivel: 'SECUNDARIA', grado: 3, seccion: 'A' },
  ];
  const tercerB = { nivel: 'SECUNDARIA', grado: 3, seccion: 'B' };
  assert.equal(aulaDestino(tercerB, 'PROMOVIDO', nuevas), 11);
  // Repite: se queda en 3.°; no hay 3.° B, va a la primera sección del grado
  assert.equal(aulaDestino(tercerB, 'REPITE', nuevas), 12);
  assert.equal(aulaDestino(tercerB, 'RETIRADO', nuevas), null);
  // No hay 5.° creado todavía
  assert.equal(aulaDestino({ nivel: 'SECUNDARIA', grado: 4, seccion: 'A' }, 'PROMOVIDO', nuevas), null);
});

test('contraseñas temporales y correos de estudiantes', () => {
  const p = generarPassword();
  assert.match(p, /^[a-km-np-z]{4}-[2-9]{4}$/);
  assert.notEqual(generarPassword(), generarPassword());
  assert.equal(correoEstudiante(' E20260001 ', 'impulso.edu.pe'), 'e20260001@alumnos.impulso.edu.pe');
});
