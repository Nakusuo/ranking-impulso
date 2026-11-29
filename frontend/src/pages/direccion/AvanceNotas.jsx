import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CajaError, Cabecera, Cargando, Filtros, cursoCorto, fechaCorta, nombreMes, nombreNivel, useApi } from '../../components/ui.jsx';

// Mismo límite que la API (services/seguimiento.js)
const DIAS_SIN_EVALUAR = 10;

const ESTADOS = {
  SIN_EVALUACIONES: { texto: 'Sin evaluaciones', clase: 'bg-peligro-suave text-peligro' },
  ATRASADO: { texto: 'Atrasado', clase: 'bg-peligro-suave text-peligro' },
  INCOMPLETO: { texto: 'Notas incompletas', clase: 'bg-rosa text-texto' },
  AL_DIA: { texto: 'Al día', clase: 'bg-acento-suave text-acento-suave-texto' },
};

function Estado({ estado }) {
  const e = ESTADOS[estado];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${e.clase}`}>{e.texto}</span>;
}

function detalleCurso(c, mes) {
  const partes = [];
  if (c.ultimaFecha) {
    partes.push(`Última evaluación el ${fechaCorta(c.ultimaFecha)}, hace ${c.diasSinEvaluar} ${c.diasSinEvaluar === 1 ? 'día' : 'días'}`);
  } else {
    partes.push('Todavía no registra ninguna evaluación este año');
  }
  partes.push(`${c.evaluacionesMes} ${c.evaluacionesMes === 1 ? 'evaluación' : 'evaluaciones'} en ${mes}`);
  if (c.incompletas) partes.push(`${c.incompletas} con muchos estudiantes sin nota`);
  return partes.join('. ') + '.';
}

export default function AvanceNotas() {
  const [params, setParams] = useSearchParams();
  const [soloPendientes, setSoloPendientes] = useState(true);
  const nivelElegido = params.get('nivel');
  const { datos, error, cargando, recargar } = useApi(`/direccion/avance-notas${nivelElegido ? `?nivel=${nivelElegido}` : ''}`);

  if (cargando && !datos) return <Cargando texto="Revisando el registro de notas" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;
  if (!datos.periodo) return <p className="text-texto-suave">No hay un año escolar activo.</p>;

  const { docentes, periodo, nivel, nivelFijo } = datos;
  const mes = nombreMes(periodo).split(' ')[0];
  const conPendientes = docentes.filter((d) => d.pendientes > 0);
  const lista = soloPendientes ? conPendientes : docentes;
  const cursosPendientes = conPendientes.reduce((s, d) => s + d.pendientes, 0);

  return (
    <div className="space-y-6">
      <Cabecera
        titulo="Avance de notas"
        descripcion={`Qué profesores tienen sus notas al día${nivel ? ` en ${nombreNivel(nivel).toLowerCase()}` : ''}. Un curso está atrasado si pasan más de ${DIAS_SIN_EVALUAR} días sin una evaluación nueva, y sus notas están incompletas si una evaluación de ${mes} tiene a más de la décima parte del aula sin nota.`}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        {!nivelFijo ? (
          <Filtros
            etiqueta="Nivel"
            valor={nivel ?? ''}
            alCambiar={(v) => setParams(v ? { nivel: v } : {}, { replace: true })}
            opciones={[
              { valor: '', texto: 'Todo el colegio' },
              { valor: 'PRIMARIA', texto: 'Primaria' },
              { valor: 'SECUNDARIA', texto: 'Secundaria' },
            ]}
          />
        ) : (
          <span />
        )}
        <Filtros
          etiqueta="Qué profesores mostrar"
          valor={soloPendientes}
          alCambiar={setSoloPendientes}
          opciones={[
            { valor: true, texto: `Con pendientes (${conPendientes.length})` },
            { valor: false, texto: `Todos (${docentes.length})` },
          ]}
        />
      </div>

      <p role="status" className="rounded-2xl bg-superficie-2 px-4 py-3 text-sm">
        {conPendientes.length === 0
          ? `Todos los profesores tienen sus notas al día.`
          : `${conPendientes.length} de ${docentes.length} profesores tienen ${cursosPendientes} ${cursosPendientes === 1 ? 'curso pendiente' : 'cursos pendientes'}.`}
      </p>

      <ul className="space-y-4">
        {lista.map((d) => {
          const cursos = soloPendientes ? d.cursos.filter((c) => c.estado !== 'AL_DIA') : d.cursos;
          return (
            <li key={d.id} className="tarjeta p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-bold">{d.nombre}</h2>
                  <p className="break-all text-xs text-texto-suave">{d.email}</p>
                </div>
                <p className="text-sm text-texto-suave">
                  {d.pendientes === 0
                    ? `${d.cursos.length} ${d.cursos.length === 1 ? 'curso' : 'cursos'}, todos al día`
                    : `${d.pendientes} de ${d.cursos.length} ${d.cursos.length === 1 ? 'curso' : 'cursos'} con pendientes`}
                </p>
              </div>
              <ul className="mt-4 divide-y divide-borde/70">
                {cursos.map((c) => (
                  <li key={`${c.aulaId}-${c.cursoId}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        <span title={c.curso}>{cursoCorto(c.curso)}</span> en {c.aula}
                        {!nivel && <span className="font-normal text-texto-suave"> {nombreNivel(c.nivel).toLowerCase()}</span>}
                      </p>
                      <p className="text-sm text-texto-suave">{detalleCurso(c, mes)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Estado estado={c.estado} />
                      <Link
                        to={`/cursos/${c.aulaId}/${c.cursoId}`}
                        className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-acento hover:bg-superficie-2"
                      >
                        Ver registro
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
