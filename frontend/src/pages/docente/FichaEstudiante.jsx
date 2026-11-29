import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { api } from '../../api.js';
import { Boton, CajaError, Cargando, Confirmar, ErrorFormulario, Selector, fechaCorta, nombreNivel, uno, useApi, useAviso } from '../../components/ui.jsx';
import { ColumnasCurso } from '../../components/Graficos.jsx';
import { claseLiteral } from '../../components/calificacion.js';
import { TIPO_OBSERVACION } from '../../components/secciones.js';
import { EtiquetaRefuerzo } from './CursoAula.jsx';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
// Fecha en Lima como "29 nov" (sin el punto de la abreviatura)
const fechaDe = (iso) => fechaCorta(new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Lima' }));

function FormObservacion({ info, estudianteId, alGuardar }) {
  const [tipo, setTipo] = useState('ACADEMICA');
  const [texto, setTexto] = useState('');
  const [delCurso, setDelCurso] = useState(true);
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const avisar = useAviso();

  const enviar = async (e) => {
    e.preventDefault();
    if (texto.trim().length < 10) return setError('Escribe la observación (mínimo 10 caracteres).');
    setGuardando(true);
    setError(null);
    try {
      await api('/observaciones', {
        method: 'POST',
        body: { estudianteId, aulaId: info.aulaId, cursoId: delCurso ? info.cursoId : null, tipo, texto: texto.trim() },
      });
      setTexto('');
      avisar('Observación enviada al tutor');
      alGuardar();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <ErrorFormulario mensaje={error} />
      <Selector id="tipo-obs" etiqueta="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
        {Object.entries(TIPO_OBSERVACION).map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </Selector>
      <div>
        <label htmlFor="texto-obs" className="mb-1 block text-sm font-medium">
          Observación
        </label>
        <textarea
          id="texto-obs"
          rows={4}
          maxLength={600}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          aria-describedby="texto-obs-ayuda"
          className="block w-full rounded-xl border border-borde bg-superficie px-3.5 py-2.5 text-base text-texto"
        />
        <p id="texto-obs-ayuda" className="mt-1 flex justify-between text-xs text-texto-suave">
          <span>La lee el tutor del aula. La familia no la ve.</span>
          <span className="tabular-nums">{texto.length} / 600</span>
        </p>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
        <input type="checkbox" checked={delCurso} onChange={(e) => setDelCurso(e.target.checked)} className="size-5 accent-[var(--acento)]" />
        Es sobre {info.curso}
      </label>
      <Boton type="submit" variante="primario" cargando={guardando}>
        Enviar al tutor
      </Boton>
    </form>
  );
}

export default function FichaEstudiante() {
  const { aulaId, cursoId, estudianteId } = useParams();
  const [params] = useSearchParams();
  const [aBorrar, setABorrar] = useState(null);
  const [borrando, setBorrando] = useState(false);
  const avisar = useAviso();
  const { datos, error, cargando, recargar } = useApi(`/mis-cursos/${aulaId}/${cursoId}/estudiantes/${estudianteId}`);

  if (cargando && !datos) return <Cargando texto="Cargando ficha" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const { info, tutor, estudiante, evolucion, actual, evaluaciones, observaciones, puedeObservar } = datos;
  const volver = `/cursos/${aulaId}/${cursoId}/aula${params.get('periodo') ? `?periodo=${params.get('periodo')}` : ''}`;
  const conNota = evaluaciones.filter((e) => e.nota != null);
  const faltas = evaluaciones.length - conNota.length;
  const anterior = evolucion.filter((m) => m.promedio != null).at(-2);

  const borrar = async () => {
    setBorrando(true);
    try {
      await api(`/observaciones/${aBorrar.id}`, { method: 'DELETE' });
      avisar('Observación borrada');
      setABorrar(null);
      recargar();
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setBorrando(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Link to={volver} className="text-sm font-semibold text-texto-suave hover:text-texto">
          Volver a {info.curso} en {info.aula}
        </Link>
        <p className="mt-2 text-sm font-semibold text-acento">
          {info.curso}, aula {info.aula} de {nombreNivel(info.nivel).toLowerCase()}
        </p>
        <h1 className="text-3xl font-bold">
          {estudiante.nombres} {estudiante.apellidos}
        </h1>
        <p className="text-sm text-texto-suave">
          Código {estudiante.codigo}
          {tutor && `. Tutoría: ${tutor}`}
        </p>
      </div>

      <section aria-label="Resumen del mes" className="tarjeta grid grid-cols-2 gap-x-6 gap-y-5 p-5 sm:p-6 lg:grid-cols-4">
        <div>
          <p className="text-sm text-texto-suave">Promedio {actual ? `de ${MESES[actual.mes - 1]}` : 'del mes'}</p>
          {actual ? (
            <p className="mt-1 flex items-center gap-2 text-2xl font-bold tabular-nums">
              {uno(actual.promedio)}
              <span className={`grid w-9 place-items-center rounded-lg py-0.5 text-xs font-bold ${claseLiteral(actual.literal)}`}>{actual.literal}</span>
            </p>
          ) : (
            <p className="mt-1 text-texto-suave">Sin notas</p>
          )}
          {actual?.promedioAula != null && <p className="text-xs text-texto-suave">El aula: {uno(actual.promedioAula)}</p>}
        </div>
        <div>
          <p className="text-sm text-texto-suave">Respecto al mes anterior</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {actual && anterior ? (actual.promedio - anterior.promedio >= 0 ? '+' : '-') + uno(Math.abs(actual.promedio - anterior.promedio)) : 'Sin datos'}
          </p>
          {anterior && <p className="text-xs text-texto-suave">En {MESES[anterior.mes - 1]}: {uno(anterior.promedio)}</p>}
        </div>
        <div>
          <p className="text-sm text-texto-suave">Asistencia del mes</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{actual?.asistenciaPct != null ? `${actual.asistenciaPct} %` : 'Sin datos'}</p>
          <p className="text-xs text-texto-suave">
            {faltas} {faltas === 1 ? 'evaluación' : 'evaluaciones'} sin nota en el año
          </p>
        </div>
        <div>
          <p className="text-sm text-texto-suave">Seguimiento</p>
          {actual?.refuerzo.nivel ? (
            <>
              <p className="mt-1.5">
                <EtiquetaRefuerzo refuerzo={actual.refuerzo} />
              </p>
              <p className="mt-1 text-xs text-texto-suave">{actual.refuerzo.motivos.join('. ')}.</p>
            </>
          ) : (
            <p className="mt-1 text-sm font-semibold">Va bien en el curso</p>
          )}
        </div>
      </section>

      <section className="tarjeta p-5 sm:p-6">
        <h2 className="font-bold">Su promedio en {info.curso}, mes a mes</h2>
        <p className="mb-5 mt-1 text-sm text-texto-suave">La raya oscura es el promedio de toda el aula ese mes.</p>
        <ColumnasCurso meses={evolucion} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="tarjeta p-5 sm:p-6">
          <h2 className="font-bold">Observaciones para el tutor</h2>
          <p className="mb-5 mt-1 text-sm text-texto-suave">
            Lo que los profesores anotaron sobre {estudiante.nombres} en esta aula.
          </p>
          {puedeObservar && <FormObservacion info={info} estudianteId={estudiante.id} alGuardar={recargar} />}
          <ul className="mt-6 space-y-3">
            {observaciones.length === 0 && <li className="text-sm text-texto-suave">Todavía no hay observaciones.</li>}
            {observaciones.map((o) => (
              <li key={o.id} className="rounded-2xl bg-superficie-2 p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">
                    {TIPO_OBSERVACION[o.tipo]}
                    {o.curso && <span className="font-normal text-texto-suave">, {o.curso}</span>}
                  </p>
                  <p className="text-xs text-texto-suave">
                    {o.autor}, {fechaDe(o.creadoEn)}. {o.leidaEn ? 'Leída por el tutor' : 'Sin leer'}
                  </p>
                </div>
                <p className="mt-2 whitespace-pre-line">{o.texto}</p>
                {o.propia && (
                  <Boton variante="fantasma" className="-ml-3 mt-1 !text-peligro" onClick={() => setABorrar(o)}>
                    Borrar
                  </Boton>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="tarjeta p-5 sm:p-6">
          <h2 className="font-bold">Notas del año</h2>
          <p className="mb-4 mt-1 text-sm text-texto-suave">
            {conNota.length} de {evaluaciones.length} evaluaciones con nota, de la más reciente a la más antigua.
          </p>
          <div className="max-h-[32rem] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-superficie text-left text-xs text-texto-suave">
                <tr className="border-b border-borde">
                  <th scope="col" className="py-2 pr-3 font-semibold">Fecha</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">Evaluación</th>
                  <th scope="col" className="py-2 text-right font-semibold">Nota</th>
                </tr>
              </thead>
              <tbody>
                {evaluaciones.map((ev) => (
                  <tr key={ev.id} className="border-b border-borde/70">
                    <td className="whitespace-nowrap py-2 pr-3 tabular-nums">{fechaCorta(ev.fecha)}</td>
                    <td className="py-2 pr-3">
                      {ev.tema}
                      <span className="block text-xs text-texto-suave">{ev.tipo}</span>
                    </td>
                    <td className={`py-2 text-right tabular-nums ${ev.nota == null ? 'text-texto-suave' : ev.nota <= 10 ? 'font-bold text-peligro' : 'font-semibold'}`}>
                      {ev.nota ?? 'Sin nota'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <Confirmar
        abierto={!!aBorrar}
        titulo="Borrar observación"
        mensaje="El tutor ya no la verá. No se puede deshacer."
        textoConfirmar="Borrar"
        cargando={borrando}
        alConfirmar={borrar}
        alCerrar={() => setABorrar(null)}
      />
    </div>
  );
}
