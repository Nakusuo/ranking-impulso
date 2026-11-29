import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { api } from '../api.js';
import { Boton, CajaError, Cargando, EtiquetaZona, Filtros, nombreMes, uno, useApi, useAviso } from '../components/ui.jsx';
import { ESTADO_META, TIPO_BENEFICIO } from '../components/secciones.js';
import { IconoMas } from '../components/Iconos.jsx';

const ESTILO_ESTADO = {
  APROBADO: 'bg-acento-suave text-acento-suave-texto',
  DESCARTADO: 'bg-superficie-2 text-texto-suave line-through',
  PROPUESTO: 'bg-superficie text-texto ring-1 ring-borde',
};
const TEXTO_ESTADO = { APROBADO: 'Aprobado', DESCARTADO: 'Descartado', PROPUESTO: 'Por revisar' };

function FilaBeneficio({ b, ocupado, alDecidir }) {
  return (
    <li className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2">
          <span className={`font-semibold ${b.estado === 'DESCARTADO' ? 'text-texto-suave line-through' : ''}`}>{b.nombre}</span>
          <span className="rounded-full bg-superficie-2 px-2 py-0.5 text-xs font-medium text-texto-suave">{TIPO_BENEFICIO[b.tipo]}</span>
          {b.anual && <span className="rounded-full bg-acento-suave px-2 py-0.5 text-xs font-semibold text-acento-suave-texto">Anual</span>}
        </p>
        <p className="mt-0.5 text-sm text-texto-suave">{b.motivo}</p>
        {b.decididoPor && b.estado !== 'PROPUESTO' && (
          <p className="text-xs text-texto-suave">
            {TEXTO_ESTADO[b.estado]} por {b.decididoPor}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {b.estado === 'PROPUESTO' ? (
          <>
            <Boton variante="fantasma" disabled={ocupado} onClick={() => alDecidir(b, 'DESCARTADO')}>
              Descartar
            </Boton>
            <Boton variante="primario" disabled={ocupado} onClick={() => alDecidir(b, 'APROBADO')}>
              Aprobar
            </Boton>
          </>
        ) : (
          <>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${ESTILO_ESTADO[b.estado]}`}>{TEXTO_ESTADO[b.estado]}</span>
            <Boton variante="fantasma" disabled={ocupado} onClick={() => alDecidir(b, 'PROPUESTO')}>
              Deshacer
            </Boton>
          </>
        )}
      </div>
    </li>
  );
}

function Impulsos({ estudiante, periodo, alCambiar }) {
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const avisar = useAviso();

  const ejecutar = async (fn, mensaje) => {
    setOcupado(true);
    try {
      await fn();
      if (mensaje) avisar(mensaje);
      alCambiar();
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setOcupado(false);
    }
  };
  const agregar = (descripcion) =>
    ejecutar(
      () => api('/metas', { method: 'POST', body: { estudianteId: estudiante.id, periodoId: periodo.id, descripcion } }),
      'Impulso agregado',
    ).then(() => setTexto(''));

  return (
    <div className="mt-4 rounded-2xl bg-superficie-2 p-4">
      <h4 className="text-sm font-bold">Impulsos del mes</h4>
      <p className="text-xs text-texto-suave">Metas cortas y medibles del plan de apoyo. Se revisan cada 2 semanas.</p>

      {estudiante.metas.length > 0 && (
        <ul className="mt-3 space-y-2">
          {estudiante.metas.map((m) => (
            <li key={m.id} className="flex flex-col gap-2 rounded-xl bg-superficie px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
              <span className={`text-sm ${m.estado === 'LOGRADA' ? 'font-semibold' : ''}`}>{m.descripcion}</span>
              <span className="flex shrink-0 items-center gap-2">
                <select
                  aria-label={`Estado de: ${m.descripcion}`}
                  value={m.estado}
                  disabled={ocupado}
                  onChange={(e) =>
                    ejecutar(() => api(`/metas/${m.id}`, { method: 'PUT', body: { descripcion: m.descripcion, estado: e.target.value } }))
                  }
                  className="min-h-9 rounded-full border border-borde bg-superficie px-3 text-sm"
                >
                  {Object.entries(ESTADO_META).map(([v, t]) => (
                    <option key={v} value={v}>
                      {t}
                    </option>
                  ))}
                </select>
                <Boton
                  variante="fantasma"
                  className="!min-h-9 !px-3 !text-peligro"
                  disabled={ocupado}
                  onClick={() => ejecutar(() => api(`/metas/${m.id}`, { method: 'DELETE' }), 'Impulso eliminado')}
                >
                  Quitar
                </Boton>
              </span>
            </li>
          ))}
        </ul>
      )}

      {estudiante.sugerencias.length > 0 && (
        <div className="mt-3">
          <p className="mb-2 text-xs font-semibold text-texto-suave">Sugeridos según sus notas y hábitos</p>
          <div className="flex flex-wrap gap-2">
            {estudiante.sugerencias.map((s) => (
              <button
                key={s}
                disabled={ocupado}
                onClick={() => agregar(s)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-superficie px-3 text-left text-sm ring-1 ring-borde hover:ring-acento disabled:opacity-60"
              >
                <IconoMas className="size-4 shrink-0 text-acento" />
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      <form
        className="mt-3 flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (texto.trim().length >= 5) agregar(texto.trim());
        }}
      >
        <label htmlFor={`meta-${estudiante.id}`} className="sr-only">
          Nuevo impulso para {estudiante.nombres}
        </label>
        <input
          id={`meta-${estudiante.id}`}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Escribe otro impulso, por ejemplo: participar una vez por clase"
          className="min-h-10 flex-1 rounded-full border border-borde bg-superficie px-4 text-sm"
        />
        <Boton type="submit" disabled={ocupado || texto.trim().length < 5}>
          Agregar
        </Boton>
      </form>
    </div>
  );
}

export default function Beneficios() {
  const { aula, periodo, soloLectura } = useOutletContext();
  const { datos, error, cargando, recargar } = useApi(`/aulas/${aula.id}/beneficios?periodo=${periodo.id}`);
  const [filtro, setFiltro] = useState('REVISAR');
  const [ocupado, setOcupado] = useState(false);
  const avisar = useAviso();

  if (cargando && !datos) return <Cargando texto="Calculando beneficios" />;
  if (error) return <CajaError error={error} alReintentar={recargar} />;

  const decidir = async (estudianteId, b, estado) => {
    await api('/beneficios/decision', {
      method: 'PUT',
      body: { estudianteId, periodoId: periodo.id, codigo: b.codigo, estado, motivo: b.motivo },
    });
  };
  const decidirUno = async (est, b, estado) => {
    setOcupado(true);
    try {
      await decidir(est.id, b, estado);
      if (estado !== 'PROPUESTO') avisar(`${b.nombre} ${estado === 'APROBADO' ? 'aprobado' : 'descartado'} para ${est.nombres}`);
      recargar();
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setOcupado(false);
    }
  };
  const aprobarTodo = async () => {
    const pendientes = datos.estudiantes.flatMap((e) => e.beneficios.filter((b) => b.estado === 'PROPUESTO').map((b) => [e.id, b]));
    setOcupado(true);
    try {
      for (let i = 0; i < pendientes.length; i += 8) {
        await Promise.all(pendientes.slice(i, i + 8).map(([id, b]) => decidir(id, b, 'APROBADO')));
      }
      avisar(`${pendientes.length} beneficios aprobados`);
      recargar();
    } catch (err) {
      avisar(err.message, 'error');
      recargar();
    } finally {
      setOcupado(false);
    }
  };

  const { resumen, estudiantes, cierreDelAnio, anual } = datos;
  const visibles = estudiantes.filter((e) =>
    filtro === 'REVISAR'
      ? e.beneficios.some((b) => b.estado === 'PROPUESTO')
      : filtro === 'IMPULSO'
        ? e.zona === 'IMPULSO'
        : true,
  );
  const enImpulso = estudiantes.filter((e) => e.zona === 'IMPULSO').length;

  return (
    <div className="space-y-6">
      <section className="tarjeta p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-bold">Beneficios e impulsos de {nombreMes(periodo)}</h2>
            <p className="mt-1 max-w-2xl text-sm text-texto-suave">
              El sistema propone beneficios según el ranking y el avance de cada estudiante. Tú decides: aprueba o descarta cada
              uno. Lo aprobado ya no se quita aunque el estudiante baje después.
            </p>
          </div>
          {resumen.propuestos > 0 && !soloLectura && (
            <Boton variante="primario" cargando={ocupado} onClick={aprobarTodo}>
              Aprobar los {resumen.propuestos} propuestos
            </Boton>
          )}
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {[
            ['Por revisar', resumen.propuestos],
            ['Aprobados', resumen.aprobados],
            ['Descartados', resumen.descartados],
            ['Impulsos activos', resumen.metas],
          ].map(([t, n]) => (
            <div key={t} className="rounded-xl bg-superficie-2 px-4 py-3">
              <dt className="text-xs text-texto-suave">{t}</dt>
              <dd className="text-lg font-bold tabular-nums">{n}</dd>
            </div>
          ))}
        </dl>
      </section>

      {cierreDelAnio && anual.length > 0 && (
        <section className="tarjeta p-6">
          <h2 className="font-bold">Cierre del año: becas y oportunidades</h2>
          <p className="mt-1 text-sm text-texto-suave">
            {nombreMes(periodo)} es el último mes del año escolar. Las becas, descuentos y orientación se proponen con el promedio
            de los índices de todo el año, así un mal mes no hace perder un beneficio grande.
          </p>
          <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {anual.slice(0, 5).map((a, i) => (
              <li key={a.id} className="rounded-xl bg-superficie-2 px-4 py-3 text-sm">
                <p className="text-xs text-texto-suave">Puesto {i + 1} del año</p>
                <p className="font-semibold">
                  {a.nombres} {a.apellidos.split(' ')[0]}
                </p>
                <p className="text-xs text-texto-suave tabular-nums">
                  Índice {uno(a.indiceAnual)}, promedio {uno(a.promedioAnual)}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Filtros
          etiqueta="Filtrar estudiantes"
          valor={filtro}
          alCambiar={setFiltro}
          opciones={[
            { valor: 'REVISAR', texto: `Por revisar ${estudiantes.filter((e) => e.beneficios.some((b) => b.estado === 'PROPUESTO')).length}` },
            { valor: 'IMPULSO', texto: `Zona Impulso ${enImpulso}` },
            { valor: 'TODOS', texto: `Todos ${estudiantes.length}` },
          ]}
        />
      </div>

      {visibles.length === 0 && (
        <p className="tarjeta px-6 py-10 text-center text-sm text-texto-suave">
          {filtro === 'REVISAR' ? 'No queda nada por revisar este mes.' : 'No hay estudiantes en este grupo.'}
        </p>
      )}

      <ul className="space-y-4">
        {visibles.map((e) => (
          <li key={e.id} className="tarjeta p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold">
                  {e.apellidos}, {e.nombres}
                </h3>
                <p className="text-sm text-texto-suave">
                  {e.puesto ? `Puesto ${e.puesto}, promedio ${uno(e.promedio)}` : 'Sin evaluación completa este mes'}
                </p>
              </div>
              {e.zona && <EtiquetaZona zona={e.zona} />}
            </div>
            <ul className="mt-2 divide-y divide-borde/70">
              {e.beneficios.map((b) => (
                <FilaBeneficio key={b.codigo} b={b} ocupado={ocupado || soloLectura} alDecidir={(b2, estado) => decidirUno(e, b2, estado)} />
              ))}
            </ul>
            {e.zona === 'IMPULSO' && !soloLectura && <Impulsos estudiante={e} periodo={periodo} alCambiar={recargar} />}
          </li>
        ))}
      </ul>
    </div>
  );
}
