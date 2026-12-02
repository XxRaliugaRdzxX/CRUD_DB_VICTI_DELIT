import { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Search, FilterX, Download, Siren, Users, Info, X, Sigma, ListOrdered } from 'lucide-react';
import { api, qs, descargarCsv } from '../api.js';
import { useOpciones, hijos } from '../opciones.js';
import { useSesion } from '../contexto/Sesion.jsx';
import { useToasts } from '../contexto/Toasts.jsx';
import Tabla, { Paginacion } from '../componentes/Tabla.jsx';
import { Tarjeta, Vacio, ErrorCarga, Modal, Confirmar, Campo, Girador, useDatos } from '../componentes/ui.jsx';
import { fmt } from '../tema.js';

const CONFIG = {
  delitos: {
    titulo: 'Delitos por mes',
    singular: 'registro de delitos',
    descripcion:
      'Número de delitos del fuero común por entidad, mes y clasificación (bien jurídico, tipo, subtipo y modalidad). Corresponde a la tabla DELITOS_POR_MES.',
    pk: 'id_delito_mes',
    valor: 'delitos_mes',
    etiquetaValor: 'Delitos',
    icono: Siren,
    perfil: false,
  },
  victimas: {
    titulo: 'Víctimas por mes',
    singular: 'registro de víctimas',
    descripcion:
      'Número de víctimas por entidad, mes, clasificación del delito y perfil (sexo y rango de edad). Corresponde a la tabla VICTIMAS_POR_MES.',
    pk: 'id_victima_mes',
    valor: 'victimas_mes',
    etiquetaValor: 'Víctimas',
    icono: Users,
    perfil: true,
  },
};

const FILTROS_VACIOS = { q: '', entidad: '', anio: '', mes: '', bien: '', tipo: '', subtipo: '', modalidad: '', sexo: '', edad: '', sin_ceros: true };

export default function Hechos({ tipo }) {
  const c = CONFIG[tipo];
  const { opciones } = useOpciones();
  const { autenticado, conSesion } = useSesion();
  const toasts = useToasts();

  const [filtros, setFiltros] = useState(FILTROS_VACIOS);
  const [busqueda, setBusqueda] = useState('');
  const [pag, setPag] = useState({ pagina: 1, tamano: 20, orden: 'id', dir: 'desc' });
  const [formulario, setFormulario] = useState(null); // { modo: 'crear' | 'editar', registro? }
  const [porEliminar, setPorEliminar] = useState(null);
  const [eliminando, setEliminando] = useState(false);
  const [resaltada, setResaltada] = useState(null);

  // Búsqueda con retardo para no consultar en cada tecla
  useEffect(() => {
    const t = setTimeout(() => {
      setFiltros((f) => (f.q === busqueda ? f : { ...f, q: busqueda }));
      setPag((p) => ({ ...p, pagina: 1 }));
    }, 350);
    return () => clearTimeout(t);
  }, [busqueda]);

  const consulta = qs({ ...filtros, ...pag });
  const { datos, cargando, error, recargar } = useDatos((señal) => api(`/${tipo}${consulta}`, { señal }), [consulta]);

  const cambiarFiltro = (campo, valor) => {
    setFiltros((f) => {
      const n = { ...f, [campo]: valor };
      // Al cambiar un nivel de la jerarquía se limpian los niveles inferiores
      const cascada = ['bien', 'tipo', 'subtipo', 'modalidad'];
      const i = cascada.indexOf(campo);
      if (i >= 0) cascada.slice(i + 1).forEach((k) => { n[k] = ''; });
      return n;
    });
    setPag((p) => ({ ...p, pagina: 1 }));
  };

  const limpiar = () => {
    setFiltros(FILTROS_VACIOS);
    setBusqueda('');
    setPag((p) => ({ ...p, pagina: 1 }));
  };

  const ordenar = (col) =>
    setPag((p) => ({ ...p, pagina: 1, orden: col, dir: p.orden === col && p.dir === 'desc' ? 'asc' : 'desc' }));

  const chips = useMemo(() => {
    if (!opciones) return [];
    const nom = (lista, id) => lista.find((x) => String(x.id) === String(id))?.nombre;
    return [
      ['entidad', 'Entidad', nom(opciones.entidades, filtros.entidad)],
      ['anio', 'Año', nom(opciones.anios, filtros.anio)],
      ['mes', 'Mes', nom(opciones.meses, filtros.mes)],
      ['bien', 'Bien jurídico', nom(opciones.bienes, filtros.bien)],
      ['tipo', 'Tipo', nom(opciones.tipos, filtros.tipo)],
      ['subtipo', 'Subtipo', nom(opciones.subtipos, filtros.subtipo)],
      ['modalidad', 'Modalidad', nom(opciones.modalidades, filtros.modalidad)],
      ['sexo', 'Sexo', nom(opciones.sexos, filtros.sexo)],
      ['edad', 'Edad', nom(opciones.rangos, filtros.edad)],
    ].filter(([k, , v]) => filtros[k] && v);
  }, [filtros, opciones]);

  const eliminar = async () => {
    setEliminando(true);
    try {
      await api(`/${tipo}/${porEliminar[c.pk]}`, { metodo: 'DELETE' });
      toasts.exito('Registro eliminado', `Se eliminó el folio ${porEliminar[c.pk]} de ${porEliminar.entidad}.`);
      setPorEliminar(null);
      recargar();
    } catch (e) {
      toasts.error('No se pudo eliminar', e.message);
    } finally {
      setEliminando(false);
    }
  };

  const alGuardar = (registro, modo, puentes) => {
    setFormulario(null);
    const extra = puentes?.length ? ` También se creó la fila puente en ${puentes.join(' y ')}.` : '';
    toasts.exito(
      modo === 'crear' ? 'Registro creado' : 'Cambios guardados',
      `Folio ${registro[c.pk]} · ${registro.entidad}, ${registro.mes} ${registro.anio}.${extra}`,
    );
    setResaltada(registro[c.pk]);
    if (modo === 'crear') {
      setPag((p) => ({ ...p, pagina: 1, orden: 'id', dir: 'desc' }));
      setFiltros(FILTROS_VACIOS);
      setBusqueda('');
    }
    recargar();
  };

  const columnas = [
    { clave: 'folio', titulo: 'Folio', orden: 'id', num: true, render: (f) => <span className="insignia insignia--suave">{f[c.pk]}</span> },
    { clave: 'entidad', titulo: 'Entidad', orden: 'entidad', render: (f) => <strong>{f.entidad}</strong> },
    {
      clave: 'periodo', titulo: 'Periodo', orden: 'mes',
      render: (f) => (
        <>
          {f.mes} {f.anio}
          <span className="secundario">{f.trimestre}</span>
        </>
      ),
    },
    {
      clave: 'clasif', titulo: 'Tipo de delito', orden: 'tipo',
      render: (f) => (
        <>
          {f.tipo_delito}
          <span className="secundario">{f.bien_juridico_afectado}</span>
        </>
      ),
    },
    {
      clave: 'sub', titulo: 'Subtipo · modalidad', orden: 'subtipo',
      render: (f) => (
        <>
          {f.subtipo_delito}
          <span className="secundario">{f.modalidad}</span>
        </>
      ),
    },
    ...(c.perfil
      ? [{
        clave: 'perfil', titulo: 'Perfil', orden: 'sexo',
        render: (f) => (
          <>
            {f.sexo}
            <span className="secundario">{f.rango_edad}</span>
          </>
        ),
      }]
      : []),
    {
      clave: 'valor', titulo: c.etiquetaValor, orden: 'valor', num: true,
      render: (f) => <span className={f[c.valor] ? 'valor-fuerte' : 'valor-cero'}>{fmt(f[c.valor])}</span>,
    },
    {
      clave: 'acciones', titulo: <span className="solo-lectores">Acciones</span>, clase: 'acciones',
      render: (f) => (
        <>
          <button type="button" className="boton-icono" aria-label={`Editar folio ${f[c.pk]}`} title="Editar"
            onClick={() => conSesion(() => setFormulario({ modo: 'editar', registro: f }))}>
            <Pencil size={16} />
          </button>
          <button type="button" className="boton-icono boton-icono--peligro" aria-label={`Eliminar folio ${f[c.pk]}`} title="Eliminar"
            onClick={() => conSesion(() => setPorEliminar(f))}>
            <Trash2 size={16} />
          </button>
        </>
      ),
    },
  ];

  const exportar = () => {
    if (!datos?.filas?.length) return;
    descargarCsv(`${tipo}_pagina_${pag.pagina}`, datos.filas, [
      { clave: c.pk, titulo: 'folio' }, { clave: 'entidad', titulo: 'entidad' }, { clave: 'anio', titulo: 'anio' },
      { clave: 'mes', titulo: 'mes' }, { clave: 'bien_juridico_afectado', titulo: 'bien_juridico' }, { clave: 'tipo_delito', titulo: 'tipo' },
      { clave: 'subtipo_delito', titulo: 'subtipo' }, { clave: 'modalidad', titulo: 'modalidad' },
      ...(c.perfil ? [{ clave: 'sexo', titulo: 'sexo' }, { clave: 'rango_edad', titulo: 'rango_edad' }] : []),
      { clave: c.valor, titulo: c.valor },
    ]);
  };

  const o = opciones;
  return (
    <div className="pagina">
      <div className="encabezado">
        <div>
          <h2>{c.titulo}</h2>
          <p>{c.descripcion}</p>
        </div>
        <div className="encabezado__acciones">
          <button type="button" className="boton boton--secundario" onClick={exportar} disabled={!datos?.filas?.length}>
            <Download size={16} aria-hidden="true" /> Exportar página
          </button>
          <button type="button" className="boton boton--primario" onClick={() => conSesion(() => setFormulario({ modo: 'crear' }))}>
            <Plus size={17} aria-hidden="true" /> Nuevo registro
          </button>
        </div>
      </div>

      <form className="filtros" role="search" aria-label={`Filtrar ${c.titulo.toLowerCase()}`} onSubmit={(e) => e.preventDefault()}>
        <Campo etiqueta="Buscar">
          {(id) => (
            <div style={{ position: 'relative' }}>
              <Search size={16} aria-hidden="true" style={{ position: 'absolute', left: 12, top: 13, color: '#9a8790' }} />
              <input id={id} type="search" placeholder="Entidad, tipo, modalidad…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} style={{ paddingLeft: 36 }} />
            </div>
          )}
        </Campo>
        <SelectFiltro etiqueta="Entidad" valor={filtros.entidad} lista={o?.entidades} alCambiar={(v) => cambiarFiltro('entidad', v)} />
        <SelectFiltro etiqueta="Mes" valor={filtros.mes} lista={o?.meses} alCambiar={(v) => cambiarFiltro('mes', v)} />
        <SelectFiltro etiqueta="Bien jurídico" valor={filtros.bien} lista={o?.bienes} alCambiar={(v) => cambiarFiltro('bien', v)} />
        <SelectFiltro etiqueta="Tipo de delito" valor={filtros.tipo} lista={o ? (filtros.bien ? hijos(o.tipos, filtros.bien) : o.tipos) : null} alCambiar={(v) => cambiarFiltro('tipo', v)} />
        <SelectFiltro etiqueta="Subtipo" valor={filtros.subtipo} lista={o ? hijos(o.subtipos, filtros.tipo) : null} alCambiar={(v) => cambiarFiltro('subtipo', v)} deshabilitado={!filtros.tipo} ayuda="Elige un tipo" />
        {c.perfil && <SelectFiltro etiqueta="Sexo" valor={filtros.sexo} lista={o?.sexos} alCambiar={(v) => cambiarFiltro('sexo', v)} />}
        {c.perfil && <SelectFiltro etiqueta="Rango de edad" valor={filtros.edad} lista={o?.rangos} alCambiar={(v) => cambiarFiltro('edad', v)} />}
        <div className="filtros__acciones">
          <label className="interruptor">
            <input type="checkbox" checked={filtros.sin_ceros} onChange={(e) => cambiarFiltro('sin_ceros', e.target.checked)} />
            Ocultar registros en cero
          </label>
          <button type="button" className="boton boton--fantasma" onClick={limpiar}>
            <FilterX size={16} aria-hidden="true" /> Limpiar
          </button>
        </div>
      </form>

      {chips.length > 0 && (
        <div className="chips" aria-label="Filtros activos">
          {chips.map(([k, et, v]) => (
            <span key={k} className="chip">
              {et}: {v}
              <button type="button" onClick={() => cambiarFiltro(k, '')} aria-label={`Quitar filtro ${et}`}>
                <X size={13} />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="rejilla rejilla--3" style={{ marginBottom: 20 }}>
        <Resumen icono={ListOrdered} titulo="Registros encontrados" valor={datos?.total} cargando={cargando && !datos} />
        <Resumen icono={Sigma} titulo={`Total de ${c.etiquetaValor.toLowerCase()}`} valor={datos?.suma} cargando={cargando && !datos} acento />
        <Resumen icono={c.icono} titulo="Acceso" texto={autenticado ? 'Edición habilitada' : 'Solo consulta · inicia sesión para editar'} />
      </div>

      <Tarjeta titulo={c.titulo} subtitulo="Ordena haciendo clic en los encabezados de la tabla." icono={c.icono}>
        {error ? (
          <ErrorCarga error={error} reintentar={recargar} />
        ) : (
          <>
            <Tabla
              columnas={columnas}
              filas={datos?.filas}
              cargando={cargando}
              orden={pag.orden}
              dir={pag.dir}
              alOrdenar={ordenar}
              claveFila={(f) => f[c.pk]}
              filaResaltada={resaltada}
              leyenda={c.titulo}
              vacio={<Vacio mensaje="Ningún registro coincide con la búsqueda o los filtros." accion={<button type="button" className="boton boton--secundario" onClick={limpiar}>Limpiar filtros</button>} />}
            />
            <Paginacion
              pagina={pag.pagina}
              tamano={pag.tamano}
              total={datos?.total ?? 0}
              cargando={cargando}
              alCambiar={(p) => setPag((x) => ({ ...x, pagina: p }))}
              alCambiarTamano={(t) => setPag((x) => ({ ...x, tamano: t, pagina: 1 }))}
            />
          </>
        )}
      </Tarjeta>

      {formulario && o && (
        <FormularioHecho
          tipo={tipo}
          config={c}
          opciones={o}
          modo={formulario.modo}
          registro={formulario.registro}
          alCerrar={() => setFormulario(null)}
          alGuardar={alGuardar}
          alEditarExistente={async (id) => {
            try {
              const r = await api(`/${tipo}/${id}`);
              setFormulario({ modo: 'editar', registro: r });
            } catch (e) {
              toasts.error('No se pudo abrir el registro', e.message);
            }
          }}
        />
      )}

      <Confirmar
        abierto={!!porEliminar}
        alCerrar={() => setPorEliminar(null)}
        alConfirmar={eliminar}
        ocupado={eliminando}
        titulo={`¿Eliminar este ${c.singular}?`}
      >
        <p>Esta acción no se puede deshacer. Se eliminará de forma permanente de la tabla {tipo === 'delitos' ? 'DELITOS_POR_MES' : 'VICTIMAS_POR_MES'}.</p>
        {porEliminar && (
          <dl>
            <dt>Folio</dt><dd>{porEliminar[c.pk]}</dd>
            <dt>Entidad</dt><dd>{porEliminar.entidad}</dd>
            <dt>Periodo</dt><dd>{porEliminar.mes} {porEliminar.anio}</dd>
            <dt>Delito</dt><dd>{porEliminar.subtipo_delito} · {porEliminar.modalidad}</dd>
            {c.perfil && <><dt>Perfil</dt><dd>{porEliminar.sexo}, {porEliminar.rango_edad}</dd></>}
            <dt>{c.etiquetaValor}</dt><dd>{fmt(porEliminar[c.valor])}</dd>
          </dl>
        )}
      </Confirmar>
    </div>
  );
}

function Resumen({ icono: Icono, titulo, valor, texto, cargando, acento }) {
  return (
    <div className="kpi" style={acento ? { '--acento': '#F6CE73', '--acento-fondo': '#FEF7E5', '--acento-texto': '#8A6510' } : undefined}>
      <div className="kpi__cabeza">
        <span className="kpi__icono" aria-hidden="true"><Icono size={18} /></span>
        {titulo}
      </div>
      <div className={`kpi__valor ${texto ? 'kpi__valor--texto' : ''}`}>{cargando ? '…' : texto ?? fmt(valor)}</div>
    </div>
  );
}

function SelectFiltro({ etiqueta, valor, lista, alCambiar, deshabilitado, ayuda }) {
  return (
    <Campo etiqueta={etiqueta}>
      {(id) => (
        <select id={id} value={valor} onChange={(e) => alCambiar(e.target.value)} disabled={!lista || deshabilitado}>
          <option value="">{deshabilitado && ayuda ? ayuda : 'Todos'}</option>
          {lista?.map((x) => (
            <option key={x.id} value={x.id}>{x.nombre}</option>
          ))}
        </select>
      )}
    </Campo>
  );
}

/** Formulario de alta y edición: valores legibles en selects en cascada, nunca ids. */
function FormularioHecho({ tipo, config: c, opciones: o, modo, registro, alCerrar, alGuardar, alEditarExistente }) {
  const inicial = registro
    ? {
      clave_ent: registro.clave_ent, id_anio: registro.id_anio, id_mes: registro.id_mes, bien: registro.id_bien_juridico,
      tipo: registro.id_tipo_delito, subtipo: registro.id_subtipo_delito, id_modalidad: registro.id_modalidad,
      id_sexo: registro.id_sexo ?? '', id_rango_edad: registro.id_rango_edad ?? '', valor: String(registro[c.valor]),
    }
    : { clave_ent: '22', id_anio: o.anios.at(-1)?.id ?? '', id_mes: '', bien: '', tipo: '', subtipo: '', id_modalidad: '', id_sexo: '', id_rango_edad: '', valor: '' };
  const [v, setV] = useState(inicial);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const poner = (campo, valor) => {
    setV((x) => {
      const n = { ...x, [campo]: valor };
      const cascada = ['bien', 'tipo', 'subtipo', 'id_modalidad'];
      const i = cascada.indexOf(campo);
      if (i >= 0) cascada.slice(i + 1).forEach((k) => { n[k] = ''; });
      return n;
    });
    setErrores((e) => ({ ...e, [campo]: undefined }));
  };

  const validar = () => {
    const e = {};
    const req = { clave_ent: 'Elige la entidad', id_anio: 'Elige el año', id_mes: 'Elige el mes', bien: 'Elige el bien jurídico', tipo: 'Elige el tipo de delito', subtipo: 'Elige el subtipo', id_modalidad: 'Elige la modalidad' };
    if (c.perfil) Object.assign(req, { id_sexo: 'Elige el sexo', id_rango_edad: 'Elige el rango de edad' });
    Object.entries(req).forEach(([k, m]) => { if (!v[k]) e[k] = m; });
    if (v.valor === '' || v.valor === null) e.valor = 'Escribe la cantidad';
    else if (!/^\d+$/.test(String(v.valor).trim())) e.valor = 'Debe ser un número entero sin signo (0 o mayor)';
    else if (Number(v.valor) > 1000000) e.valor = 'El valor parece demasiado alto (máximo 1,000,000)';
    setErrores(e);
    return !Object.keys(e).length;
  };

  const enviar = async (ev) => {
    ev.preventDefault();
    setErrorGeneral(null);
    if (!validar()) return;
    setOcupado(true);
    const cuerpo = {
      clave_ent: Number(v.clave_ent), id_anio: Number(v.id_anio), id_mes: Number(v.id_mes), id_modalidad: Number(v.id_modalidad),
      [c.valor]: Number(v.valor),
      ...(c.perfil ? { id_sexo: Number(v.id_sexo), id_rango_edad: Number(v.id_rango_edad) } : {}),
    };
    try {
      const r = modo === 'crear'
        ? await api(`/${tipo}`, { metodo: 'POST', cuerpo })
        : await api(`/${tipo}/${registro[c.pk]}`, { metodo: 'PUT', cuerpo });
      alGuardar(r.registro, modo, r.puentesCreados);
    } catch (e) {
      setErrorGeneral(e);
    } finally {
      setOcupado(false);
    }
  };

  const select = (campo, etiqueta, lista, { deshabilitado, ayuda, placeholder = 'Selecciona…' } = {}) => (
    <Campo etiqueta={etiqueta} requerido error={errores[campo]} ayuda={deshabilitado ? ayuda : undefined}>
      {(id, aria) => (
        <select id={id} {...aria} value={v[campo]} onChange={(e) => poner(campo, e.target.value)} disabled={deshabilitado}>
          <option value="">{placeholder}</option>
          {lista.map((x) => (
            <option key={x.id} value={x.id}>{x.nombre}</option>
          ))}
        </select>
      )}
    </Campo>
  );

  return (
    <Modal
      abierto
      alCerrar={alCerrar}
      ancho={720}
      titulo={modo === 'crear' ? `Nuevo ${c.singular}` : `Editar folio ${registro[c.pk]}`}
      descripcion="Elige los valores por su nombre: el sistema resuelve las claves y crea, si hace falta, el periodo y la clasificación estatal."
      pie={
        <>
          <button type="button" className="boton boton--secundario" onClick={alCerrar} disabled={ocupado}>Cancelar</button>
          <button type="submit" form="form-hecho" className="boton boton--primario" disabled={ocupado}>
            {ocupado && <Girador />} {modo === 'crear' ? 'Crear registro' : 'Guardar cambios'}
          </button>
        </>
      }
    >
      <form id="form-hecho" className="formulario formulario--dos" onSubmit={enviar} noValidate>
        {errorGeneral && (
          <div className="aviso-linea completo" role="alert">
            <Info size={18} aria-hidden="true" />
            <div>
              <strong>{errorGeneral.message}</strong>
              {errorGeneral.detalle?.idExistente && (
                <div style={{ marginTop: 8 }}>
                  <button type="button" className="boton boton--secundario boton--chico" onClick={() => alEditarExistente(errorGeneral.detalle.idExistente)}>
                    Abrir el folio {errorGeneral.detalle.idExistente}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
        {select('clave_ent', 'Entidad federativa', o.entidades)}
        <div className="formulario formulario--dos" style={{ gap: 12 }}>
          {select('id_anio', 'Año', o.anios)}
          {select('id_mes', 'Mes', o.meses)}
        </div>
        {select('bien', 'Bien jurídico afectado', o.bienes)}
        {select('tipo', 'Tipo de delito', hijos(o.tipos, v.bien), { deshabilitado: !v.bien, ayuda: 'Primero elige el bien jurídico' })}
        {select('subtipo', 'Subtipo de delito', hijos(o.subtipos, v.tipo), { deshabilitado: !v.tipo, ayuda: 'Primero elige el tipo de delito' })}
        {select('id_modalidad', 'Modalidad', hijos(o.modalidades, v.subtipo), { deshabilitado: !v.subtipo, ayuda: 'Primero elige el subtipo' })}
        {c.perfil && select('id_sexo', 'Sexo de la víctima', o.sexos)}
        {c.perfil && select('id_rango_edad', 'Rango de edad', o.rangos)}
        <Campo etiqueta={`Número de ${c.etiquetaValor.toLowerCase()}`} requerido error={errores.valor} ayuda="Entero de 0 en adelante">
          {(id, aria) => (
            <input id={id} {...aria} type="number" inputMode="numeric" min="0" step="1" value={v.valor}
              onChange={(e) => { setV((x) => ({ ...x, valor: e.target.value })); setErrores((er) => ({ ...er, valor: undefined })); }} />
          )}
        </Campo>
      </form>
    </Modal>
  );
}
