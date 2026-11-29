// Leer listas de estudiantes desde Excel o CSV, y descargar archivos CSV.

/** Quita tildes y espacios para comparar encabezados: "Código del estudiante" → "codigodelestudiante". */
const normalizar = (t) =>
  String(t ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

// Encabezados que se reconocen (incluye los del reporte de nómina del SIAGIE)
const COLUMNAS = {
  codigo: ['codigo', 'codigodelestudiante', 'codigoestudiante', 'cod', 'codigosiagie'],
  dni: ['dni', 'documento', 'nrodocumento', 'numerodocumento', 'numerodedocumento', 'documentodeidentidad'],
  nombres: ['nombres', 'nombre', 'nombresdelestudiante'],
  apellidos: ['apellidos', 'apellido', 'apellidosdelestudiante'],
  paterno: ['apellidopaterno', 'paterno', 'appaterno'],
  materno: ['apellidomaterno', 'materno', 'apmaterno'],
};

function columnaDe(encabezados, campo) {
  return encabezados.findIndex((h) => COLUMNAS[campo].includes(h));
}

/** Lee un CSV simple (separado por comas o punto y coma, con comillas opcionales). */
export function leerCsv(texto) {
  const lineas = texto.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lineas.length) return [];
  const sep = (lineas[0].match(/;/g) || []).length > (lineas[0].match(/,/g) || []).length ? ';' : ',';
  return lineas.map((linea) => {
    const celdas = [];
    let actual = '';
    let entreComillas = false;
    for (let i = 0; i < linea.length; i++) {
      const c = linea[i];
      if (c === '"' && linea[i + 1] === '"' && entreComillas) {
        actual += '"';
        i++;
      } else if (c === '"') entreComillas = !entreComillas;
      else if (c === sep && !entreComillas) {
        celdas.push(actual);
        actual = '';
      } else actual += c;
    }
    celdas.push(actual);
    return celdas;
  });
}

/**
 * Convierte las filas de la hoja en estudiantes. Busca la fila de encabezados en las primeras 15
 * (los reportes suelen traer un título arriba). Devuelve { estudiantes, faltan } donde faltan son
 * las columnas obligatorias que no se encontraron.
 */
export function filasAEstudiantes(filas) {
  const inicio = filas.slice(0, 15).findIndex((f) => {
    const h = f.map(normalizar);
    return columnaDe(h, 'nombres') >= 0 && columnaDe(h, 'codigo') >= 0;
  });
  if (inicio < 0) return { estudiantes: [], faltan: ['código', 'nombres', 'apellidos'] };
  const h = filas[inicio].map(normalizar);
  const col = Object.fromEntries(Object.keys(COLUMNAS).map((k) => [k, columnaDe(h, k)]));
  const tieneApellidos = col.apellidos >= 0 || col.paterno >= 0;
  if (!tieneApellidos) return { estudiantes: [], faltan: ['apellidos'] };

  const celda = (fila, i) => (i >= 0 ? String(fila[i] ?? '').trim().replace(/\s+/g, ' ') : '');
  const estudiantes = filas
    .slice(inicio + 1)
    .map((f) => ({
      codigo: celda(f, col.codigo),
      // Excel guarda el DNI como número y se pierde el cero inicial: 01234567 → 1234567
      dni: celda(f, col.dni).replace(/^(\d{1,7})$/, (d) => d.padStart(8, '0')),
      nombres: celda(f, col.nombres),
      apellidos: col.apellidos >= 0 ? celda(f, col.apellidos) : `${celda(f, col.paterno)} ${celda(f, col.materno)}`.trim(),
    }))
    .filter((e) => e.codigo || e.nombres || e.apellidos);
  return { estudiantes, faltan: [] };
}

/** Filas (arreglos de celdas) de un archivo .xlsx o .csv elegido por el usuario. */
export async function leerFilas(archivo) {
  const nombre = archivo.name.toLowerCase();
  if (nombre.endsWith('.csv') || nombre.endsWith('.txt')) return leerCsv(await archivo.text());
  if (nombre.endsWith('.xlsx')) {
    const { readSheet } = await import('read-excel-file/browser'); // se carga solo cuando hace falta
    return readSheet(archivo);
  }
  throw new Error('Usa un archivo de Excel (.xlsx) o CSV (.csv). Si tienes un .xls antiguo, guárdalo como .xlsx.');
}

/** Lee un archivo .xlsx o .csv con la lista de estudiantes. */
export async function leerArchivoEstudiantes(archivo) {
  return filasAEstudiantes(await leerFilas(archivo));
}

const COLUMNAS_APODERADO = {
  codigoEstudiante: ['codigodelestudiante', 'codigoestudiante', 'codigo', 'codigodelalumno'],
  dni: ['dnidelapoderado', 'dniapoderado', 'dni', 'documentodelapoderado'],
  nombre: ['nombredelapoderado', 'apoderado', 'nombreapoderado', 'nombrecompleto', 'nombre', 'apellidosynombres'],
  parentesco: ['parentesco', 'relacion'],
  email: ['correo', 'correodelapoderado', 'email'],
  telefono: ['telefono', 'celular', 'telefonodelapoderado'],
};

/**
 * Filas de la hoja → vínculos { codigoEstudiante, dni, nombre, parentesco, email, telefono }.
 * Devuelve { filas, faltan } con las columnas obligatorias que no se encontraron.
 */
export function filasAApoderados(filas) {
  const buscar = (h, campo) => h.findIndex((x) => COLUMNAS_APODERADO[campo].includes(x));
  const inicio = filas.slice(0, 15).findIndex((f) => {
    const h = f.map(normalizar);
    return buscar(h, 'codigoEstudiante') >= 0 && buscar(h, 'dni') >= 0;
  });
  if (inicio < 0) return { filas: [], faltan: ['código del estudiante', 'DNI del apoderado', 'nombre del apoderado'] };
  const h = filas[inicio].map(normalizar);
  const col = Object.fromEntries(Object.keys(COLUMNAS_APODERADO).map((k) => [k, buscar(h, k)]));
  if (col.nombre < 0) return { filas: [], faltan: ['nombre del apoderado'] };
  const celda = (f, i) => (i >= 0 ? String(f[i] ?? '').trim().replace(/\s+/g, ' ') : '');
  const lista = filas
    .slice(inicio + 1)
    .map((f) => ({
      codigoEstudiante: celda(f, col.codigoEstudiante),
      dni: celda(f, col.dni).replace(/^(\d{1,7})$/, (d) => d.padStart(8, '0')),
      nombre: celda(f, col.nombre),
      parentesco: celda(f, col.parentesco),
      email: celda(f, col.email),
      telefono: celda(f, col.telefono),
    }))
    .filter((x) => x.codigoEstudiante || x.dni || x.nombre);
  return { filas: lista, faltan: [] };
}

export function problemasDeApoderado(x) {
  const p = [];
  if (!x.codigoEstudiante) p.push('código del estudiante');
  if (!/^[0-9A-Za-z]{8,12}$/.test(x.dni)) p.push('DNI de 8 dígitos');
  if (x.nombre.length < 3) p.push('nombre del apoderado');
  if (x.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x.email)) p.push('correo');
  return p;
}

/** Revisa cada fila antes de enviarla, con las mismas reglas que la API. */
export function problemasDeFila(e) {
  const p = [];
  if (e.codigo.length < 3) p.push('código de al menos 3 caracteres');
  else if (!/^[0-9A-Za-z-]+$/.test(e.codigo)) p.push('el código solo puede tener letras, números y guiones');
  if (e.nombres.length < 2) p.push('nombres');
  if (e.apellidos.length < 2) p.push('apellidos');
  if (e.dni && !/^[0-9A-Za-z]{8,12}$/.test(e.dni)) p.push('DNI de 8 dígitos');
  return p;
}

/** Descarga un CSV que Excel abre bien (con BOM y punto y coma). */
export function descargarCsv(nombreArchivo, filas) {
  const escapar = (v) => {
    const t = String(v ?? '');
    return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const contenido = '﻿' + filas.map((f) => f.map(escapar).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([contenido], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
