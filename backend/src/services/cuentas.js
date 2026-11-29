// Cuentas de acceso: contraseñas temporales y cuentas de estudiantes.
import { randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';

// Sin letras ni números que se confundan al leerlos impresos (0/O, 1/l/I)
const LETRAS = 'abcdefghijkmnpqrstuvwxyz';
const NUMEROS = '23456789';

/** Contraseña temporal fácil de dictar o imprimir, ej. "kmtr-4829". */
export function generarPassword() {
  const parte = (alfabeto, n) => Array.from({ length: n }, () => alfabeto[randomInt(alfabeto.length)]).join('');
  return `${parte(LETRAS, 4)}-${parte(NUMEROS, 4)}`;
}

export const hashPassword = (password) => bcrypt.hash(password, 10);

/** Correo de la cuenta de un estudiante: <código>@alumnos.<dominio del colegio>. */
export const correoEstudiante = (codigo, dominio) => `${codigo.trim().toLowerCase()}@alumnos.${dominio}`;

export async function dominioDelColegio(client) {
  const { rows } = await client.query('SELECT dominio_correo FROM colegio WHERE id = 1');
  return rows[0]?.dominio_correo ?? 'colegio.edu.pe';
}

/**
 * Crea un estudiante con su cuenta y lo matricula en un aula.
 * La contraseña es temporal: debe cambiarla al primer ingreso. Se devuelve una sola vez.
 */
export async function crearEstudianteConCuenta(client, { nombres, apellidos, codigo, dni }, aula, dominio) {
  const password = generarPassword();
  const email = correoEstudiante(codigo, dominio);
  const { rows: u } = await client.query(
    `INSERT INTO usuarios (nombre, email, password_hash, rol, debe_cambiar_password)
     VALUES ($1, $2, $3, 'ESTUDIANTE', true) RETURNING id`,
    [`${nombres} ${apellidos}`, email, await hashPassword(password)],
  );
  const { rows: e } = await client.query(
    `INSERT INTO estudiantes (nombres, apellidos, codigo, dni, usuario_id) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [nombres, apellidos, codigo, dni || null, u[0].id],
  );
  await client.query('INSERT INTO matriculas (estudiante_id, aula_id, anio_id) VALUES ($1, $2, $3)', [e[0].id, aula.id, aula.anio_id]);
  return { id: e[0].id, nombres, apellidos, codigo, email, password };
}
