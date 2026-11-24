import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularRanking } from '../src/services/indice.js';
import { proponerAnuales, proponerMensuales, resumenAnual, sugerirMetas } from '../src/services/beneficios.js';

const registro = (extra = {}) => ({
  id: 1, asistencia_pct: 95, puntualidad_pct: 95, tareas_pct: 95, lectura_pct: 80,
  conv_participacion: 3, conv_respeto: 3, conv_equipo: 3, ...extra,
});
const alumno = (id, notaMat, notaCom, anterior, reg = {}) => ({
  id, nombres: `A${id}`, apellidos: `B${id}`, codigo: `C${id}`,
  registro: registro(reg),
  notas: [
    { cursoId: 1, curso: 'Matemática', priorizado: true, nota: notaMat },
    { cursoId: 2, curso: 'Comunicación', priorizado: true, nota: notaCom },
  ],
  notasAnteriores: anterior == null ? [] : [{ cursoId: 1, curso: 'Matemática', priorizado: true, nota: anterior }],
});

const datos = [
  alumno(1, 18, 18, 18), alumno(2, 17, 17, 17), alumno(3, 16, 16, 16), alumno(4, 15, 15, 15), alumno(5, 15, 16, 15),
  alumno(6, 14, 14, 14),
  alumno(7, 14, 15, 12), // salió de la Zona Impulso
  alumno(8, 10, 13, 11, { tareas_pct: 60, lectura_pct: 50 }), // Zona Impulso, Matemática es su curso más bajo
];
const aula = { nivel: 'SECUNDARIA', grado: 3 };
const resultado = calcularRanking(datos, aula.nivel);
const propuestas = proponerMensuales(resultado, datos, aula);
const de = (id) => propuestas.filter((p) => p.estudianteId === id).map((p) => p.codigo);

test('el Top 5 recibe diploma, insignia y rol de mentor', () => {
  for (const e of resultado.top5) {
    assert.ok(de(e.id).includes('DIPLOMA_MES'));
    assert.ok(de(e.id).includes('INSIGNIA_DESTACADO'));
    assert.ok(de(e.id).includes('MENTOR_PAR'));
  }
});

test('la Zona Impulso recibe plan de apoyo, reforzamiento en su curso más bajo y mentor', () => {
  for (const codigo of ['PLAN_APOYO', 'REFORZAMIENTO', 'ACOMPANAMIENTO_MENTOR']) assert.ok(de(8).includes(codigo));
  // Si además subió su promedio, también puede entrar al Top mejora (lo dice el manual)
  assert.ok(de(8).includes('MENCION_MEJORA'));
  const ref = propuestas.find((p) => p.estudianteId === 8 && p.codigo === 'REFORZAMIENTO');
  assert.match(ref.motivo, /Matemática/);
});

test('quien sale de la Zona Impulso recibe la insignia Superación y la mención de mejora', () => {
  assert.ok(de(7).includes('INSIGNIA_SUPERACION'));
  assert.ok(de(7).includes('MENCION_MEJORA'));
});

test('nadie en Zona Impulso recibe beneficios del Top 5', () => {
  assert.ok(!de(8).includes('DIPLOMA_MES'));
});

test('los impulsos sugeridos apuntan a lo más débil y son como máximo 3', () => {
  const metas = sugerirMetas(datos[7], { mes: 11 });
  assert.ok(metas.length <= 3);
  assert.match(metas[0], /Matemática.*diciembre/);
  assert.ok(metas.some((m) => /tareas/.test(m)));
});

test('beneficios anuales: beca para el Top 5 del año, COAR desde 2.° y descuento para quien más mejoró', () => {
  const anual = resumenAnual([resultado, resultado]);
  const p = proponerAnuales(anual, aula, 2);
  assert.equal(p.filter((x) => x.codigo === 'MEDIA_BECA').length, 5);
  assert.equal(p.filter((x) => x.codigo === 'ORIENTACION_COAR').length, 5);
  assert.equal(p.filter((x) => x.codigo === 'ORIENTACION_UNIVERSITARIA').length, 0); // solo 4.° y 5.°
  // En primaria no hay orientación COAR
  const primaria = proponerAnuales(anual, { nivel: 'PRIMARIA', grado: 5 }, 2);
  assert.equal(primaria.filter((x) => x.codigo === 'ORIENTACION_COAR').length, 0);
});
