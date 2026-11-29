import { test } from 'node:test';
import assert from 'node:assert/strict';
import { consejosEnCasa } from '../src/services/familia.js';

const habitosBien = { asistencia: 98, puntualidad: 95, tareas: 95, lectura: 90 };

test('las metas del mes y el curso más bajo van primero', () => {
  const c = consejosEnCasa({
    nombre: 'Fernanda',
    zona: 'IMPULSO',
    notasPorCurso: [{ curso: 'Inglés', promedio: 12.4 }, { curso: 'Comunicación', promedio: 11.2 }, { curso: 'Arte', promedio: 16 }],
    habitos: habitosBien,
    metas: [{ descripcion: 'Entregar todas las tareas de la semana', estado: 'EN_CURSO' }, { descripcion: 'Vieja', estado: 'LOGRADA' }],
  });
  assert.equal(c[0].titulo, 'Acompañe sus metas del mes');
  assert.match(c[0].texto, /entregar todas las tareas/);
  assert.doesNotMatch(c[0].texto, /Vieja/);
  assert.equal(c[1].titulo, 'Refuercen Comunicación');
  assert.match(c[1].texto, /11,2/);
});

test('los hábitos bajos generan consejos concretos, como máximo 4', () => {
  const c = consejosEnCasa({
    nombre: 'Diego',
    zona: 'AVANCE',
    notasPorCurso: [{ curso: 'Matemática', promedio: 12 }],
    habitos: { asistencia: 80, puntualidad: 70, tareas: 60, lectura: 40 },
    metas: [],
  });
  assert.equal(c.length, 4);
  assert.deepEqual(c.map((x) => x.titulo), ['Refuercen Matemática', 'Revisen juntos las tareas', 'Cuiden la asistencia', 'Lleguen a tiempo']);
});

test('sin problemas: reconocimiento si está en la Zona Destacada, o un consejo general', () => {
  const destacado = consejosEnCasa({ nombre: 'Ana', zona: 'DESTACADA', notasPorCurso: [{ curso: 'Arte', promedio: 18 }], habitos: habitosBien });
  assert.deepEqual(destacado.map((x) => x.titulo), ['Reconozca su esfuerzo']);
  const general = consejosEnCasa({ nombre: 'Ana', zona: null });
  assert.deepEqual(general.map((x) => x.titulo), ['Conversen sobre el colegio']);
});
