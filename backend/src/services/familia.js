// Consejos para la familia: qué hacer en casa según las notas, los hábitos y los impulsos del mes.
// Función pura: no toca la base de datos, así se puede probar sola.

import { UMBRAL_IMPULSO } from './indice.js';

const MAXIMO = 4;
const uno = (n) => Number(n).toFixed(1).replace('.', ',');

/**
 * @param {object} d
 * @param {string} d.nombre nombre del estudiante
 * @param {'DESTACADA'|'AVANCE'|'IMPULSO'|null} d.zona
 * @param {Array<{curso:string, promedio:number|null}>} d.notasPorCurso
 * @param {{asistencia:number, puntualidad:number, tareas:number, lectura:number}|null} d.habitos
 * @param {Array<{descripcion:string, estado:string}>} d.metas impulsos del mes
 * @returns {Array<{titulo:string, texto:string}>} hasta 4 consejos, del más urgente al más general
 */
export function consejosEnCasa({ nombre, zona, notasPorCurso = [], habitos = null, metas = [] }) {
  const consejos = [];
  const agregar = (titulo, texto) => consejos.push({ titulo, texto });

  const enCurso = metas.filter((m) => m.estado === 'EN_CURSO');
  if (enCurso.length) {
    agregar(
      'Acompañe sus metas del mes',
      `${nombre} acordó con su tutor(a): ${enCurso.map((m) => m.descripcion.charAt(0).toLowerCase() + m.descripcion.slice(1)).join('; ')}. Pregúntele cada semana cómo va y celebre cada avance.`,
    );
  }

  const conNota = notasPorCurso.filter((c) => c.promedio != null).sort((a, b) => a.promedio - b.promedio);
  const masBajo = conNota[0];
  if (masBajo && masBajo.promedio <= UMBRAL_IMPULSO) {
    agregar(
      `Refuercen ${masBajo.curso}`,
      `Es su curso más bajo este mes (${uno(masBajo.promedio)}). Pídale que le explique lo último que vio en clase: enseñar algo es la mejor forma de repasarlo. Si se traba, que lo anote y lo pregunte a su profesor(a).`,
    );
  }

  if (habitos) {
    if (habitos.tareas < 85) {
      agregar('Revisen juntos las tareas', `Entregó el ${habitos.tareas} % de sus tareas. Revisen la agenda cada noche y separen un horario fijo, sin pantallas, para hacerlas.`);
    }
    if (habitos.asistencia < 90) {
      agregar('Cuiden la asistencia', `Asistió al ${habitos.asistencia} % de los días. Cada clase perdida se acumula: si falta por salud, avise al tutor(a) para que la falta quede justificada.`);
    }
    if (habitos.puntualidad < 85) {
      agregar('Lleguen a tiempo', `Llegó puntual el ${habitos.puntualidad} % de los días. Dejar la mochila y el uniforme listos la noche anterior ayuda mucho.`);
    }
    if (habitos.lectura < 75) {
      agregar('Lean un rato cada día', `Cumplió el ${habitos.lectura} % de la hora de lectura. Leer juntos 20 minutos al día, de lo que a ${nombre} le guste, mejora todos los cursos.`);
    }
  }

  if (zona === 'DESTACADA') {
    agregar('Reconozca su esfuerzo', `${nombre} está entre los mejores de su aula este mes. Dígale qué hizo bien (su constancia, sus tareas) más que la nota: así mantiene el hábito.`);
  }
  if (!consejos.length) {
    agregar('Conversen sobre el colegio', `Pregúntele qué aprendió hoy y qué le costó. Cinco minutos al día de interés de la familia hacen la diferencia.`);
  }
  return consejos.slice(0, MAXIMO);
}
