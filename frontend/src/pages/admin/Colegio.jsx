import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api.js';
import {
  Boton,
  Cabecera,
  CajaError,
  Campo,
  Cargando,
  Casilla,
  Confirmar,
  ErrorFormulario,
  MESES,
  Modal,
  Selector,
  erroresPorCampo,
  useApi,
  useAviso,
} from '../../components/ui.jsx';
import { IconoCandado } from '../../components/Iconos.jsx';

const ESTADO_ANIO = { ACTIVO: 'En curso', PREPARACION: 'En preparación', CERRADO: 'Cerrado' };
const NOMBRE_TRAMO = { BIMESTRE: 'Bimestre', TRIMESTRE: 'Trimestre' };
const mesTitulo = (m) => MESES[m - 1].charAt(0).toUpperCase() + MESES[m - 1].slice(1);
const rangoMeses = (a, b) => (a === b ? mesTitulo(a) : `${mesTitulo(a)} a ${MESES[b - 1]}`);

/** Reparte los meses en tramos parejos (igual que la API). */
function dividir(mesInicio, mesFin, tipo) {
  const cantidad = tipo === 'BIMESTRE' ? 4 : 3;
  const meses = mesFin - mesInicio + 1;
  if (meses < cantidad) return [];
  const base = Math.floor(meses / cantidad);
  const sobran = meses % cantidad;
  const tramos = [];
  let mes = mesInicio;
  for (let i = 0; i < cantidad; i++) {
    const largo = base + (i < sobran ? 1 : 0);
    tramos.push({ numero: i + 1, mesInicio: mes, mesFin: mes + largo - 1 });
    mes += largo;
  }
  return tramos;
}

function DatosColegio({ colegio, alGuardar }) {
  const [v, setV] = useState({
    nombre: colegio?.nombre ?? '',
    codigoModular: colegio?.codigoModular ?? '',
    ugel: colegio?.ugel ?? '',
    direccion: colegio?.direccion ?? '',
    dominioCorreo: colegio?.dominioCorreo ?? '',
    tienePrimaria: colegio?.tienePrimaria ?? true,
    tieneSecundaria: colegio?.tieneSecundaria ?? true,
  });
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const avisar = useAviso();

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setErrores({});
    setError(null);
    try {
      await api('/admin/colegio', { method: 'PUT', body: v });
      avisar('Datos del colegio guardados');
      alGuardar();
    } catch (err) {
      setErrores(erroresPorCampo(err));
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const campo = (clave, etiqueta, extra = {}) => (
    <Campo
      id={clave}
      etiqueta={etiqueta}
      value={v[clave]}
      error={errores[clave]}
      onChange={(e) => setV((p) => ({ ...p, [clave]: e.target.value }))}
      {...extra}
    />
  );

  return (
    <form onSubmit={guardar} noValidate className="tarjeta space-y-4 p-6">
      <h2 className="text-lg font-bold">Datos del colegio</h2>
      <ErrorFormulario mensaje={error} />
      {campo('nombre', 'Nombre del colegio', { autoComplete: 'organization' })}
      <div className="grid gap-4 sm:grid-cols-2">
        {campo('codigoModular', 'Código modular (opcional)')}
        {campo('ugel', 'UGEL (opcional)')}
      </div>
      {campo('direccion', 'Dirección (opcional)', { autoComplete: 'street-address' })}
      {campo('dominioCorreo', 'Dominio de los correos', {
        ayuda: `Las cuentas de estudiantes serán código@alumnos.${v.dominioCorreo || 'micolegio.edu.pe'}`,
        placeholder: 'micolegio.edu.pe',
      })}
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Niveles que tiene el colegio</legend>
        <div className="flex flex-wrap gap-6">
          <Casilla id="primaria" etiqueta="Primaria" checked={v.tienePrimaria} onChange={(e) => setV((p) => ({ ...p, tienePrimaria: e.target.checked }))} />
          <Casilla
            id="secundaria"
            etiqueta="Secundaria"
            checked={v.tieneSecundaria}
            onChange={(e) => setV((p) => ({ ...p, tieneSecundaria: e.target.checked }))}
          />
        </div>
        {errores.tienePrimaria && <p className="mt-1 text-sm text-peligro">{errores.tienePrimaria}</p>}
      </fieldset>
      <div className="flex justify-end">
        <Boton type="submit" variante="primario" cargando={guardando}>
          Guardar datos
        </Boton>
      </div>
    </form>
  );
}

/** Editar meses (solo en preparación) y bimestres o trimestres de un año. */
function FormAnio({ anio, alGuardar, alCerrar }) {
  const enPreparacion = anio.estado === 'PREPARACION';
  const [mesInicio, setMesInicio] = useState(anio.mesInicio);
  const [mesFin, setMesFin] = useState(anio.mesFin);
  const [tipoTramo, setTipoTramo] = useState(anio.tipoTramo);
  const [tramos, setTramos] = useState(anio.tramos.map(({ numero, mesInicio: a, mesFin: b }) => ({ numero, mesInicio: a, mesFin: b })));
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const avisar = useAviso();

  const repartir = (a, b, tipo) => setTramos(dividir(a, b, tipo));
  const cambiarTramo = (i, campo, valor) =>
    setTramos((ts) => {
      const nuevos = ts.map((t) => ({ ...t }));
      nuevos[i][campo] = Number(valor);
      // Cada tramo siguiente empieza justo después del anterior y dura al menos un mes
      for (let j = i + 1; j < nuevos.length; j++) {
        nuevos[j].mesInicio = nuevos[j - 1].mesFin + 1;
        if (nuevos[j].mesFin < nuevos[j].mesInicio) nuevos[j].mesFin = nuevos[j].mesInicio;
      }
      nuevos.at(-1).mesFin = mesFin;
      return nuevos;
    });

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    try {
      await api(`/admin/anios/${anio.id}`, { method: 'PUT', body: { mesInicio, mesFin, tipoTramo, tramos } });
      avisar(`Año ${anio.anio} actualizado`);
      alGuardar();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const opcionesMes = (desde = 1, hasta = 12) =>
    MESES.map((m, i) => i + 1)
      .filter((m) => m >= desde && m <= hasta)
      .map((m) => (
        <option key={m} value={m}>
          {mesTitulo(m)}
        </option>
      ));

  return (
    <form onSubmit={guardar} noValidate className="space-y-5">
      <ErrorFormulario mensaje={error} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Selector
          id="mesInicio"
          etiqueta="Empieza en"
          value={mesInicio}
          disabled={!enPreparacion}
          onChange={(e) => {
            const v = Number(e.target.value);
            setMesInicio(v);
            repartir(v, mesFin, tipoTramo);
          }}
        >
          {opcionesMes(1, mesFin)}
        </Selector>
        <Selector
          id="mesFin"
          etiqueta="Termina en"
          value={mesFin}
          disabled={!enPreparacion}
          onChange={(e) => {
            const v = Number(e.target.value);
            setMesFin(v);
            repartir(mesInicio, v, tipoTramo);
          }}
        >
          {opcionesMes(mesInicio, 12)}
        </Selector>
        <Selector
          id="tipoTramo"
          etiqueta="Se divide en"
          value={tipoTramo}
          onChange={(e) => {
            setTipoTramo(e.target.value);
            repartir(mesInicio, mesFin, e.target.value);
          }}
        >
          <option value="BIMESTRE">4 bimestres</option>
          <option value="TRIMESTRE">3 trimestres</option>
        </Selector>
      </div>
      {!enPreparacion && <p className="text-xs text-texto-suave">Los meses de un año en curso ya no se cambian; sí sus tramos.</p>}

      <fieldset>
        <legend className="mb-2 text-sm font-medium">{tipoTramo === 'BIMESTRE' ? 'Bimestres' : 'Trimestres'}</legend>
        {tramos.length === 0 ? (
          <p className="text-sm text-peligro">El año es muy corto para dividirlo así.</p>
        ) : (
          <ul className="space-y-2">
            {tramos.map((t, i) => (
              <li key={t.numero} className="grid grid-cols-[6rem_1fr] items-center gap-3 rounded-xl bg-superficie-2 px-3 py-2 sm:grid-cols-[8rem_1fr_1fr]">
                <span className="text-sm font-semibold">
                  {NOMBRE_TRAMO[tipoTramo]} {t.numero}
                </span>
                <span className="text-sm text-texto-suave">desde {mesTitulo(t.mesInicio)}</span>
                <label className="col-span-2 flex items-center gap-2 text-sm sm:col-span-1">
                  <span className="text-texto-suave">hasta</span>
                  {i === tramos.length - 1 ? (
                    <span className="font-medium">{mesTitulo(mesFin)}</span>
                  ) : (
                    <select
                      value={t.mesFin}
                      onChange={(e) => cambiarTramo(i, 'mesFin', e.target.value)}
                      className="min-h-10 flex-1 rounded-lg border border-borde bg-superficie px-2"
                      aria-label={`Último mes del ${NOMBRE_TRAMO[tipoTramo].toLowerCase()} ${t.numero}`}
                    >
                      {opcionesMes(t.mesInicio, mesFin - (tramos.length - 1 - i))}
                    </select>
                  )}
                </label>
              </li>
            ))}
          </ul>
        )}
      </fieldset>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Boton type="button" onClick={alCerrar}>
          Cancelar
        </Boton>
        <Boton type="submit" variante="primario" cargando={guardando} disabled={!tramos.length}>
          Guardar
        </Boton>
      </div>
    </form>
  );
}

/** Primer año escolar, cuando el colegio recién empieza a usar el sistema. */
function PrimerAnio({ alCrear }) {
  const hoy = new Date();
  const [anio, setAnio] = useState(hoy.getMonth() >= 10 ? hoy.getFullYear() + 1 : hoy.getFullYear());
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const crear = async () => {
    setGuardando(true);
    setError(null);
    try {
      await api('/admin/anios', { method: 'POST', body: { anio, mesInicio: 3, mesFin: 12, tipoTramo: 'BIMESTRE' } });
      alCrear();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };
  return (
    <div className="space-y-3">
      <p className="text-sm text-texto-suave">Todavía no hay un año escolar. Créalo para empezar a armar las aulas.</p>
      <ErrorFormulario mensaje={error} />
      <div className="flex flex-wrap items-end gap-3">
        <Campo id="anio" etiqueta="Año" type="number" value={anio} onChange={(e) => setAnio(Number(e.target.value))} className="w-32" />
        <Boton variante="primario" cargando={guardando} onClick={crear}>
          Crear año {anio}
        </Boton>
      </div>
      <p className="text-xs text-texto-suave">Se crea de marzo a diciembre en bimestres; luego puedes ajustarlo.</p>
    </div>
  );
}

export default function Colegio() {
  const colegio = useApi('/admin/colegio');
  const anios = useApi('/admin/anios');
  const [editando, setEditando] = useState(null);
  const [cierre, setCierre] = useState(null); // { anio, tramo }
  const [cerrando, setCerrando] = useState(false);
  const avisar = useAviso();

  const cambiarCierre = async () => {
    const { anio, tramo } = cierre;
    setCerrando(true);
    try {
      await api(`/admin/anios/${anio.id}/tramos/${tramo.numero}/${tramo.cerrado ? 'reabrir' : 'cerrar'}`, { method: 'POST' });
      avisar(
        tramo.cerrado
          ? `${NOMBRE_TRAMO[anio.tipoTramo]} ${tramo.numero} reabierto: los profesores pueden volver a editar sus notas`
          : `${NOMBRE_TRAMO[anio.tipoTramo]} ${tramo.numero} cerrado: sus notas quedan fijas`,
      );
      setCierre(null);
      anios.recargar();
    } catch (err) {
      avisar(err.message, 'error');
    } finally {
      setCerrando(false);
    }
  };

  if (colegio.cargando || anios.cargando) return <Cargando texto="Cargando datos del colegio" />;
  if (colegio.error || anios.error) return <CajaError error={colegio.error || anios.error} alReintentar={() => (colegio.recargar(), anios.recargar())} />;

  const visibles = anios.datos.filter((a) => a.estado !== 'CERRADO');
  const cerrados = anios.datos.filter((a) => a.estado === 'CERRADO');

  return (
    <div className="space-y-6">
      <Cabecera titulo="Colegio y año escolar" descripcion="Los datos del colegio, los meses del año escolar y sus bimestres o trimestres." />

      <div className="grid gap-6 xl:grid-cols-2">
        <DatosColegio key={JSON.stringify(colegio.datos)} colegio={colegio.datos} alGuardar={colegio.recargar} />

        <section className="tarjeta space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Año escolar</h2>
            {visibles.some((a) => a.estado === 'ACTIVO') && (
              <Link to="/admin/cambio-de-anio" className="text-sm font-semibold text-acento hover:underline">
                Preparar el año siguiente
              </Link>
            )}
          </div>
          {anios.datos.length === 0 && <PrimerAnio alCrear={anios.recargar} />}
          {visibles.map((a) => (
            <article key={a.id} className="rounded-2xl border border-borde p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xl font-bold">{a.anio}</p>
                  <p className="text-sm text-texto-suave">
                    {ESTADO_ANIO[a.estado]}, de {rangoMeses(a.mesInicio, a.mesFin).toLowerCase()}. {a.aulas} aulas y {a.estudiantes} estudiantes.
                  </p>
                </div>
                <Boton onClick={() => setEditando(a)}>Editar</Boton>
              </div>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {a.tramos.map((t) => (
                  <li key={t.numero} className="flex items-center justify-between gap-2 rounded-xl bg-superficie-2 px-3 py-2 text-sm">
                    <span>
                      <span className="flex items-center gap-1.5 font-semibold">
                        {t.cerrado && <IconoCandado className="size-4" />}
                        {NOMBRE_TRAMO[a.tipoTramo]} {t.numero}
                      </span>
                      <span className="block text-texto-suave">
                        {rangoMeses(t.mesInicio, t.mesFin)}
                        {t.cerrado ? ', cerrado' : ''}
                      </span>
                    </span>
                    {a.estado === 'ACTIVO' && (
                      <Boton variante="fantasma" className="!px-3" onClick={() => setCierre({ anio: a, tramo: t })}>
                        {t.cerrado ? 'Reabrir' : 'Cerrar'}
                      </Boton>
                    )}
                  </li>
                ))}
              </ul>
            </article>
          ))}
          {cerrados.length > 0 && (
            <p className="text-sm text-texto-suave">Años cerrados: {cerrados.map((a) => a.anio).join(', ')}.</p>
          )}
        </section>
      </div>

      <Confirmar
        abierto={!!cierre}
        titulo={cierre ? `${cierre.tramo.cerrado ? 'Reabrir' : 'Cerrar'} el ${NOMBRE_TRAMO[cierre.anio.tipoTramo].toLowerCase()} ${cierre.tramo.numero}` : ''}
        mensaje={
          !cierre
            ? ''
            : cierre.tramo.cerrado
              ? 'Los profesores podrán volver a cambiar sus notas y su asistencia sin pedir corrección. Úsalo solo si se cerró por error.'
              : 'Sus notas y su asistencia quedan fijas: para cambiar una nota, el profesor deberá pedirte una corrección. La libreta de este periodo queda como final.'
        }
        textoConfirmar={cierre?.tramo.cerrado ? 'Reabrir' : 'Cerrar'}
        variante={cierre?.tramo.cerrado ? 'peligro' : 'primario'}
        cargando={cerrando}
        alConfirmar={cambiarCierre}
        alCerrar={() => setCierre(null)}
      />

      <Modal abierto={!!editando} alCerrar={() => setEditando(null)} titulo={editando ? `Año escolar ${editando.anio}` : ''}>
        {editando && (
          <FormAnio
            anio={editando}
            alCerrar={() => setEditando(null)}
            alGuardar={() => {
              setEditando(null);
              anios.recargar();
            }}
          />
        )}
      </Modal>
    </div>
  );
}
