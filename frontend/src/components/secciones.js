import {
  IconoAula,
  IconoBeneficio,
  IconoCalendario,
  IconoColegio,
  IconoCorreccion,
  IconoEstudiantes,
  IconoFamilia,
  IconoLibreta,
  IconoLibro,
  IconoNotas,
  IconoPersonal,
  IconoRanking,
  IconoRegistro,
} from './Iconos.jsx';

// Secciones de un aula (tutor y dirección): se usan en el menú lateral y en la barra de celular.
export const SECCIONES_AULA = [
  { ruta: 'ranking', texto: 'Ranking', Icono: IconoRanking },
  { ruta: 'notas', texto: 'Notas', Icono: IconoNotas },
  { ruta: 'libreta', texto: 'Libreta', Icono: IconoLibreta },
  { ruta: 'registro', texto: 'Hábitos del mes', Icono: IconoRegistro },
  { ruta: 'beneficios', texto: 'Beneficios', Icono: IconoBeneficio },
  { ruta: 'estudiantes', texto: 'Estudiantes', Icono: IconoEstudiantes },
  { ruta: 'familias', texto: 'Familias', Icono: IconoFamilia },
];

// Administración del colegio (solo dirección)
export const SECCIONES_ADMIN = [
  { ruta: '/admin/colegio', texto: 'Colegio y año', Icono: IconoColegio },
  { ruta: '/admin/cursos', texto: 'Cursos y evaluaciones', Icono: IconoLibro },
  { ruta: '/admin/aulas', texto: 'Aulas y profesores', Icono: IconoAula },
  { ruta: '/admin/personal', texto: 'Personal', Icono: IconoPersonal },
  { ruta: '/admin/familias', texto: 'Familias', Icono: IconoFamilia },
  { ruta: '/admin/correcciones', texto: 'Correcciones', Icono: IconoCorreccion },
  { ruta: '/admin/cambio-de-anio', texto: 'Cambio de año', Icono: IconoCalendario },
];

export const NOMBRE_ROL = {
  DIRECTOR: 'Dirección',
  DOCENTE: 'Docente',
  ESTUDIANTE: 'Estudiante',
  APODERADO: 'Familia',
};

/** Texto del rol bajo el nombre: el tutor es un docente con un aula a cargo. */
export const textoRol = (u) => (u.rol === 'DOCENTE' && u.esTutor ? 'Docente y tutor(a)' : NOMBRE_ROL[u.rol]);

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
