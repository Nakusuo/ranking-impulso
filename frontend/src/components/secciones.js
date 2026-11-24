import { IconoBeneficio, IconoEstudiantes, IconoNotas, IconoRanking, IconoRegistro } from './Iconos.jsx';

// Secciones de un aula (tutor y dirección): se usan en el menú lateral y en la barra de celular.
export const SECCIONES_AULA = [
  { ruta: 'ranking', texto: 'Ranking', Icono: IconoRanking },
  { ruta: 'notas', texto: 'Notas', Icono: IconoNotas },
  { ruta: 'registro', texto: 'Hábitos del mes', Icono: IconoRegistro },
  { ruta: 'beneficios', texto: 'Beneficios', Icono: IconoBeneficio },
  { ruta: 'estudiantes', texto: 'Estudiantes', Icono: IconoEstudiantes },
];

export const NOMBRE_ROL = {
  DIRECTOR: 'Dirección',
  TUTOR: 'Tutoría de aula',
  DOCENTE: 'Profesor de curso',
  ESTUDIANTE: 'Estudiante',
};

export const TIPO_BENEFICIO = {
  RECONOCIMIENTO: 'Reconocimiento',
  OPORTUNIDAD: 'Oportunidad',
  APOYO: 'Apoyo',
};

export const ESTADO_META = {
  EN_CURSO: 'En curso',
  LOGRADA: 'Lograda',
  NO_LOGRADA: 'No lograda',
};
