import { useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router';
import { Boton, CajaError, Cargando, Filtros, cursoCorto, nombreNivel, uno, useApi, useAviso } from '../components/ui.jsx';
import { ESCALA_LITERAL, claseLiteral, mesesTramo, nombreTramo } from '../components/calificacion.js';
import { IconoDescargar } from '../components/Iconos.jsx';

/**
 * Libreta del aula en Excel: una hoja con la letra de cada curso (para pasarla al SIAGIE)
 * y otra con los promedios numéricos. La librería se carga solo al exportar.
 */
async function exportarExcel(d) {
  const { default: escribir } = await import('write-excel-file/browser');
  const titulo = `${d.colegio?.nombre ?? 'Colegio'}, aula ${d.aula.nombre} de ${nombreNivel(d.aula.nivel).toLowerCase()}, ${nombreTramo(d.tramo).toLowerCase()} ${d.aula.anio}`;
  const encabezado = (extra) =>
    ['N.°', 'Código', 'DNI', 'Apellidos y nombres', ...d.cursos.map((c) => c.nombre), ...extra].map((value) => ({
      value,
      fontWeight: 'bold',
      backgroundColor: '#DCE5C4', // musgo claro de la paleta
      wrap: true,
      alignVertical: 'center',
    }));
  const filas = (valor, extra) =>
    d.estudiantes.map((e, i) => [
      i + 1,
      e.codigo,
      e.dni ?? '',
      `${e.apellidos}, ${e.nombres}`,
      ...d.cursos.map((c) => valor(e.cursos[c.id])),
      ...extra(e),
    ]);
  const titulos = (texto) => [[{ value: titulo, fontWeight: 'bold', columnSpan: 4 }], [{ value: texto, columnSpan: 4 }], []];
  const columnas = [{ width: 5 }, { width: 16 }, { width: 11 }, { width: 34 }, ...d.cursos.map(() => ({ width: 14 })), { width: 10 }, { width: 10 }];

  const hojaLetras = [
    ...titulos('Calificativo por curso (AD, A, B, C)'),
    encabezado(['Faltas', 'Tardanzas']),
    ...filas((x) => x?.literal ?? '', (e) => [e.asistencia?.faltas ?? '', e.asistencia?.tardes ?? '']),
  ];
  const hojaNotas = [
    ...titulos('Promedio por curso (0 a 20, redondeado)'),
    encabezado([]),
    ...filas((x) => (x ? x.nota : ''), () => []),
  ];
  const nombreArchivo = `libreta-${d.aula.nombre.replace(/[^0-9A-Za-z]+/g, '')}-${d.aula.nivel.toLowerCase()}-${d.tramo.tipo.toLowerCase()}${d.tramo.numero}-${d.aula.anio}.xlsx`;
  await escribir([
    { data: hojaLetras, sheet: 'Calificativos', columns: columnas, stickyRowsCount: 4 },
    { data: hojaNotas, sheet: 'Promedios', columns: columnas, stickyRowsCount: 4 },
  ]).toFile(nombreArchivo);
}

export default function Libreta() {
  const { aula } = useOutletContext();
  const [params, setParams] = useSearchParams();
  const tramoElegido = params.get('tramo');
  const { datos, error, cargando, recargar } = useApi(`/aulas/${aula.id}/libreta${tramoElegido ? `?tramo=${tramoElegido}` : ''}`);
  const [exportando, setExportando] = useState(false);
  const avisar = useAviso();

  if (cargando && !datos) return <Cargando texto="Armando la libreta" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { tramos, tramo, cursos, estudiantes } = datos;
  const elegir = (n) => {
    const p = new URLSearchParams(params);
    p.set('tramo', String(n));
    setParams(p, { replace: true });
  };
  const conteo = (letra) =>
    estudiantes.reduce((s, e) => s + Object.values(e.cursos).filter((x) => x?.literal === letra).length, 0);

  const exportar = async () => {
    setExportando(true);
    try {
      await exportarExcel(datos);
      avisar('Libreta descargada en Excel');
    } catch {
      avisar('No se pudo crear el archivo de Excel', 'error');
    } finally {
      setExportando(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Filtros
          etiqueta="Bimestre o trimestre"
          valor={tramo.numero}
          alCambiar={elegir}
          opciones={tramos.map((t) => ({ valor: t.numero, texto: `${nombreTramo(t)}${t.cerrado ? ', cerrado' : ''}` }))}
        />
        <Boton onClick={exportar} cargando={exportando}>
          <IconoDescargar />
          Descargar Excel para el SIAGIE
        </Boton>
      </div>

      <section className="tarjeta flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-sm">
        <p>
          <span className="font-semibold">{nombreTramo(tramo)}</span>, de {mesesTramo(tramo)}.{' '}
          {tramo.cerrado ? 'Cerrado: estas son las notas finales.' : 'Abierto: las notas pueden cambiar hasta que la dirección lo cierre.'}
        </p>
        <ul className="flex flex-wrap gap-2" aria-label="Calificativos del aula">
          {ESCALA_LITERAL.map((e) => (
            <li key={e.letra} className="flex items-center gap-1.5">
              <span className={`inline-block min-w-9 rounded-full px-2 py-0.5 text-center text-xs font-bold ${claseLiteral(e.letra)}`}>{e.letra}</span>
              <span className="tabular-nums text-texto-suave">{conteo(e.letra)}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="tarjeta overflow-x-auto">
        <table className="w-full min-w-max text-sm">
          <thead className="text-xs text-texto-suave">
            <tr className="border-b border-borde">
              <th scope="col" className="sticky left-0 z-10 bg-superficie py-3 pl-5 pr-3 text-left font-semibold">
                Estudiante
              </th>
              {cursos.map((c) => (
                <th key={c.id} scope="col" className="px-2 py-3 text-center font-semibold" title={`${c.nombre}. Profesor(a): ${c.docente ?? 'sin asignar'}`}>
                  <span className="text-texto">{cursoCorto(c.nombre)}</span>
                </th>
              ))}
              <th scope="col" className="border-l border-borde px-3 py-3 text-right font-semibold">
                Asistencia
              </th>
            </tr>
          </thead>
          <tbody>
            {estudiantes.map((e) => (
              <tr key={e.id} className="border-b border-borde/70 hover:bg-superficie-2/60">
                <th scope="row" className="sticky left-0 bg-superficie py-2.5 pl-5 pr-3 text-left font-semibold">
                  {e.apellidos}, {e.nombres}
                </th>
                {cursos.map((c) => {
                  const x = e.cursos[c.id];
                  return (
                    <td key={c.id} className="px-2 py-2 text-center" title={x ? `Promedio ${uno(x.promedio)}` : 'Sin notas'}>
                      {x ? (
                        <span className="inline-flex items-center gap-1.5">
                          <span className={`inline-block min-w-9 rounded-full px-2 py-0.5 text-xs font-bold ${claseLiteral(x.literal)}`}>{x.literal}</span>
                          <span className="w-5 text-left text-xs tabular-nums text-texto-suave">{x.nota}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-texto-suave">Sin notas</span>
                      )}
                    </td>
                  );
                })}
                <td className="border-l border-borde px-3 py-2 text-right tabular-nums">
                  {e.asistencia ? (
                    <>
                      <span className="font-semibold">{e.asistencia.asistenciaPct} %</span>
                      <span className="block text-xs text-texto-suave">
                        {e.asistencia.faltas} {e.asistencia.faltas === 1 ? 'falta' : 'faltas'}, {e.asistencia.tardes}{' '}
                        {e.asistencia.tardes === 1 ? 'tardanza' : 'tardanzas'}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs text-texto-suave">Sin registro</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-texto-suave">
        Cada curso muestra su letra y el promedio redondeado: AD 18 a 20, A 14 a 17, B 11 a 13, C 0 a 10. El Excel trae una
        hoja con las letras y otra con los promedios, listas para pasarlas al SIAGIE.
      </p>
    </div>
  );
}
