import { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Search, Library, Link2, ShieldAlert, Info } from 'lucide-react';
import { api } from '../api.js';
import { recargarOpciones } from '../opciones.js';
import { useSesion } from '../contexto/Sesion.jsx';
import { useToasts } from '../contexto/Toasts.jsx';
import Tabla, { Paginacion } from '../componentes/Tabla.jsx';
import { Tarjeta, Vacio, ErrorCarga, Modal, Confirmar, Campo, Girador, Esqueleto, useDatos } from '../componentes/ui.jsx';
import { fmt } from '../tema.js';

const normalizar = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function Catalogos() {
  const { conSesion } = useSesion();
  const toasts = useToasts();
  const { datos: lista, error: errorLista } = useDatos(() => api('/catalogos'), []);
  const [actual, setActual] = useState('entidades');
  const cat = lista?.find((c) => c.clave === actual);
  const { datos, cargando, error, recargar } = useDatos((s) => api(`/catalogos/${actual}`, { señal: s }), [actual]);

  // Catálogos padre (para selects de llaves foráneas y nombres legibles)
  const padres = useMemo(() => [...new Set(cat?.campos.filter((f) => f.tipo === 'fk').map((f) => f.catalogo) ?? [])], [cat]);
  const [listasPadre, setListasPadre] = useState({});
  useEffect(() => {
    padres.forEach((p) => {
      if (!listasPadre[p]) api(`/catalogos/${p}`).then((d) => setListasPadre((x) => ({ ...x, [p]: d.filas })));
    });
  }, [padres, listasPadre]);

  const [busqueda, setBusqueda] = useState('');
  const [orden, setOrden] = useState({ col: 'id', dir: 'asc' });
  const [pag, setPag] = useState({ pagina: 1, tamano: 20 });
  const [form, setForm] = useState(null);
  const [porEliminar, setPorEliminar] = useState(null);
  const [eliminando, setEliminando] = useState(false);
  const [resaltada, setResaltada] = useState(null);

  useEffect(() => {
    setBusqueda('');
    setOrden({ col: 'id', dir: 'asc' });
    setPag((p) => ({ ...p, pagina: 1 }));
  }, [actual]);

  const visibles = useMemo(() => {
    if (!datos?.filas || !cat) return [];
    const q = normalizar(busqueda);
    const texto = (f) => cat.campos.map((c) => (c.tipo === 'fk' ? f[`${c.col}__nombre`] : f[c.col])).join(' ');
    const filtradas = q ? datos.filas.filter((f) => normalizar(`${f.id} ${texto(f)}`).includes(q)) : datos.filas;
    const val = (f) => {
      if (orden.col === 'id' || orden.col === 'dependientes') return f[orden.col];
      const campo = cat.campos.find((c) => c.col === orden.col);
      return campo?.tipo === 'fk' ? f[`${campo.col}__nombre`] : f[orden.col];
    };
    return [...filtradas].sort((a, b) => {
      const x = val(a);
      const y = val(b);
      const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es');
      return orden.dir === 'asc' ? r : -r;
    });
  }, [datos, cat, busqueda, orden]);

  const pagina = visibles.slice((pag.pagina - 1) * pag.tamano, pag.pagina * pag.tamano);

  const nombreFila = (f) =>
    cat?.campos.filter((c) => c.tipo !== 'fk' && c.col !== cat.pk).map((c) => f[c.col]).join(' · ') ||
    cat?.campos.map((c) => f[`${c.col}__nombre`]).join(' · ');

  const eliminar = async () => {
    setEliminando(true);
    try {
      const r = await api(`/catalogos/${actual}/${porEliminar.id}`, { metodo: 'DELETE' });
      toasts.exito('Registro eliminado', `Se eliminó «${r.eliminado}» de ${cat.titulo}.`);
      setPorEliminar(null);
      recargarOpciones();
      recargar();
    } catch (e) {
      toasts.aviso('No se puede eliminar', e.message);
      setPorEliminar(null);
    } finally {
      setEliminando(false);
    }
  };

  const columnas = cat
    ? [
      { clave: 'id', titulo: cat.pk === 'clave_ent' ? 'Clave' : 'ID', orden: 'id', num: true, render: (f) => <span className="insignia insignia--suave">{f.id}</span> },
      ...cat.campos
        .filter((c) => c.col !== cat.pk)
        .map((c) => ({
          clave: c.col, titulo: c.etiqueta, orden: c.col,
          render: (f) => (c.tipo === 'fk' ? <span className="insignia insignia--durazno">{f[`${c.col}__nombre`]}</span> : <strong>{f[c.col]}</strong>),
        })),
      {
        clave: 'dependientes', titulo: 'En uso por', orden: 'dependientes', num: true,
        render: (f) => (f.dependientes ? <span title={cat.dependientes.join(', ')}>{fmt(f.dependientes)}</span> : <span className="valor-cero">Sin uso</span>),
      },
      {
        clave: 'acciones', titulo: <span className="solo-lectores">Acciones</span>, clase: 'acciones',
        render: (f) => (
          <>
            <button type="button" className="boton-icono" aria-label={`Editar ${nombreFila(f)}`} title="Editar" onClick={() => conSesion(() => setForm({ modo: 'editar', fila: f }))}>
              <Pencil size={16} />
            </button>
            <button type="button" className="boton-icono boton-icono--peligro" aria-label={`Eliminar ${nombreFila(f)}`} title="Eliminar" onClick={() => conSesion(() => setPorEliminar(f))}>
              <Trash2 size={16} />
            </button>
          </>
        ),
      },
    ]
    : [];

  const grupos = lista ? [...new Set(lista.map((c) => c.grupo))] : [];

  return (
    <div className="pagina">
      <div className="encabezado">
        <div>
          <h2>Catálogos</h2>
          <p>
            Tablas de referencia que dan significado a los hechos. Todas las llaves foráneas usan <code>ON DELETE RESTRICT</code>: un
            valor en uso no se puede borrar, y aquí se avisa antes de intentarlo.
          </p>
        </div>
      </div>

      <div className="rejilla" style={{ gridTemplateColumns: 'minmax(0, 260px) minmax(0, 1fr)', alignItems: 'start' }} id="cat-rejilla">
        <Tarjeta titulo="Tablas" icono={Library} className="cat-lista">
          {errorLista && <ErrorCarga error={errorLista} />}
          {!lista && !errorLista && Array.from({ length: 8 }, (_, i) => <Esqueleto key={i} alto={34} className="mb8" />)}
          {grupos.map((g) => (
            <div key={g} style={{ marginBottom: 12 }}>
              <p className="lateral__grupo-titulo" style={{ color: 'var(--terracota)', padding: '4px 4px' }}>{g}</p>
              <div role="tablist" aria-orientation="vertical" aria-label={g} style={{ display: 'grid', gap: 2 }}>
                {lista.filter((c) => c.grupo === g).map((c) => (
                  <button
                    key={c.clave}
                    type="button"
                    role="tab"
                    aria-selected={actual === c.clave}
                    onClick={() => setActual(c.clave)}
                    className={`boton ${actual === c.clave ? 'boton--secundario' : 'boton--fantasma'}`}
                    style={{ justifyContent: 'flex-start', fontWeight: actual === c.clave ? 700 : 500, color: actual === c.clave ? 'var(--carmesi)' : undefined }}
                  >
                    {c.puente ? <Link2 size={15} aria-hidden="true" /> : <Library size={15} aria-hidden="true" />} {c.titulo}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </Tarjeta>

        <Tarjeta
          titulo={cat?.titulo ?? 'Catálogo'}
          subtitulo={cat ? `${fmt(datos?.filas?.length ?? 0)} registros · referenciado por: ${cat.dependientes.join(', ')}` : ''}
          icono={cat?.puente ? Link2 : Library}
          acciones={
            <button type="button" className="boton boton--primario boton--chico" disabled={!cat} onClick={() => conSesion(() => setForm({ modo: 'crear' }))}>
              <Plus size={16} aria-hidden="true" /> Agregar
            </button>
          }
        >
          {cat?.puente && (
            <div className="aviso-linea" style={{ marginBottom: 14 }}>
              <Info size={18} aria-hidden="true" />
              <span>
                Es una <strong>tabla puente</strong>. Normalmente no hace falta editarla: los formularios de delitos y víctimas la crean
                automáticamente cuando se necesita una combinación nueva.
              </span>
            </div>
          )}
          <div style={{ position: 'relative', marginBottom: 14, maxWidth: 360 }}>
            <label htmlFor="buscar-cat" className="solo-lectores">Buscar en el catálogo</label>
            <Search size={16} aria-hidden="true" style={{ position: 'absolute', left: 12, top: 13, color: '#9a8790' }} />
            <input id="buscar-cat" type="search" placeholder="Buscar…" value={busqueda} style={{ paddingLeft: 36 }}
              onChange={(e) => { setBusqueda(e.target.value); setPag((p) => ({ ...p, pagina: 1 })); }} />
          </div>
          {error ? (
            <ErrorCarga error={error} reintentar={recargar} />
          ) : (
            <>
              <Tabla
                columnas={columnas}
                filas={pagina}
                cargando={cargando || !cat}
                orden={orden.col}
                dir={orden.dir}
                alOrdenar={(col) => setOrden((o) => ({ col, dir: o.col === col && o.dir === 'asc' ? 'desc' : 'asc' }))}
                claveFila={(f) => f.id}
                filaResaltada={resaltada}
                leyenda={cat?.titulo}
                vacio={<Vacio />}
              />
              <Paginacion pagina={pag.pagina} tamano={pag.tamano} total={visibles.length} alCambiar={(p) => setPag((x) => ({ ...x, pagina: p }))}
                alCambiarTamano={(t) => setPag({ pagina: 1, tamano: t })} />
            </>
          )}
        </Tarjeta>
      </div>

      {form && cat && (
        <FormularioCatalogo
          cat={cat}
          modo={form.modo}
          fila={form.fila}
          listasPadre={listasPadre}
          alCerrar={() => setForm(null)}
          alGuardar={(r, modo) => {
            setForm(null);
            toasts.exito(modo === 'crear' ? 'Registro agregado' : 'Cambios guardados', `«${r.nombre}» en ${cat.titulo}.`);
            setResaltada(r.fila.id);
            recargarOpciones();
            setListasPadre({});
            recargar();
          }}
        />
      )}

      {porEliminar && porEliminar.dependientes > 0 ? (
        <Modal
          abierto
          alCerrar={() => setPorEliminar(null)}
          titulo="Este registro está en uso"
          rol="alertdialog"
          ancho={500}
          pie={<button type="button" className="boton boton--primario" onClick={() => setPorEliminar(null)}>Entendido</button>}
        >
          <div className="confirmar">
            <span className="confirmar__icono" style={{ background: 'var(--ocre-50)', color: 'var(--ocre-700)' }} aria-hidden="true">
              <ShieldAlert size={26} />
            </span>
            <div>
              <p>
                <strong>«{nombreFila(porEliminar)}»</strong> no se puede eliminar porque {fmt(porEliminar.dependientes)} registro(s) de{' '}
                {cat.dependientes.join(' o ')} dependen de él.
              </p>
              <p style={{ marginTop: 8, color: 'var(--texto-suave)' }}>
                La base de datos protege la integridad referencial (<code>ON DELETE RESTRICT</code>). Para eliminarlo, primero elimina o
                reasigna esos registros.
              </p>
            </div>
          </div>
        </Modal>
      ) : (
        <Confirmar abierto={!!porEliminar} alCerrar={() => setPorEliminar(null)} alConfirmar={eliminar} ocupado={eliminando} titulo="¿Eliminar este registro?">
          <p>Se eliminará de forma permanente de {cat?.titulo}. No tiene registros que dependan de él.</p>
          {porEliminar && (
            <dl>
              <dt>{cat.pk === 'clave_ent' ? 'Clave' : 'ID'}</dt><dd>{porEliminar.id}</dd>
              <dt>Valor</dt><dd>{nombreFila(porEliminar)}</dd>
            </dl>
          )}
        </Confirmar>
      )}
    </div>
  );
}

function FormularioCatalogo({ cat, modo, fila, listasPadre, alCerrar, alGuardar }) {
  const [v, setV] = useState(() => Object.fromEntries(cat.campos.map((c) => [c.col, fila ? String(fila[c.col] ?? '') : ''])));
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [ocupado, setOcupado] = useState(false);

  // Nombre legible de una fila del catálogo padre (cada catálogo tiene su columna descriptiva)
  const nombrePadre = (_catalogo, f) =>
    f.entidad ?? f.anio ?? f.trimestre ?? f.mes ?? f.bien_juridico_afectado ?? f.tipo_delito ?? f.subtipo_delito ?? f.modalidad ?? f.sexo ?? f.rango_edad ?? `#${f.id}`;

  const validar = () => {
    const e = {};
    cat.campos.forEach((c) => {
      if (modo === 'editar' && c.soloAlCrear) return;
      const val = String(v[c.col] ?? '').trim();
      if (!val) e[c.col] = `${c.etiqueta} es obligatorio`;
      else if (c.tipo === 'texto' && val.length > c.max) e[c.col] = `Máximo ${c.max} caracteres`;
      else if (c.tipo === 'entero') {
        if (!/^\d+$/.test(val)) e[c.col] = 'Debe ser un número entero';
        else if (Number(val) < c.min || Number(val) > c.max) e[c.col] = `Debe estar entre ${c.min} y ${c.max}`;
      }
    });
    setErrores(e);
    return !Object.keys(e).length;
  };

  const enviar = async (ev) => {
    ev.preventDefault();
    setErrorGeneral('');
    if (!validar()) return;
    setOcupado(true);
    const cuerpo = Object.fromEntries(cat.campos.map((c) => [c.col, c.tipo === 'texto' ? v[c.col].trim() : Number(v[c.col])]));
    try {
      const r = modo === 'crear'
        ? await api(`/catalogos/${cat.clave}`, { metodo: 'POST', cuerpo })
        : await api(`/catalogos/${cat.clave}/${fila.id}`, { metodo: 'PUT', cuerpo });
      alGuardar(r, modo);
    } catch (e) {
      setErrorGeneral(e.message);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Modal
      abierto
      alCerrar={alCerrar}
      titulo={modo === 'crear' ? `Agregar a ${cat.titulo}` : `Editar en ${cat.titulo}`}
      ancho={520}
      pie={
        <>
          <button type="button" className="boton boton--secundario" onClick={alCerrar} disabled={ocupado}>Cancelar</button>
          <button type="submit" form="form-cat" className="boton boton--primario" disabled={ocupado}>
            {ocupado && <Girador />} {modo === 'crear' ? 'Agregar' : 'Guardar cambios'}
          </button>
        </>
      }
    >
      <form id="form-cat" className="formulario" onSubmit={enviar} noValidate>
        {errorGeneral && (
          <div className="aviso-linea" role="alert">
            <Info size={18} aria-hidden="true" /> <span>{errorGeneral}</span>
          </div>
        )}
        {cat.campos.map((c) => (
          <Campo key={c.col} etiqueta={c.etiqueta} requerido error={errores[c.col]}
            ayuda={c.soloAlCrear && modo === 'editar' ? 'La llave primaria no se modifica desde aquí' : c.tipo === 'entero' ? `Entre ${c.min} y ${c.max}` : c.tipo === 'texto' ? `Hasta ${c.max} caracteres` : undefined}>
            {(id, aria) =>
              c.tipo === 'fk' ? (
                <select id={id} {...aria} value={v[c.col]} onChange={(e) => setV((x) => ({ ...x, [c.col]: e.target.value }))} disabled={!listasPadre[c.catalogo]}>
                  <option value="">{listasPadre[c.catalogo] ? 'Selecciona…' : 'Cargando…'}</option>
                  {listasPadre[c.catalogo]?.map((p) => (
                    <option key={p.id} value={p.id}>{nombrePadre(c.catalogo, p)}</option>
                  ))}
                </select>
              ) : (
                <input id={id} {...aria} type={c.tipo === 'entero' ? 'number' : 'text'} inputMode={c.tipo === 'entero' ? 'numeric' : undefined}
                  maxLength={c.max} value={v[c.col]} disabled={modo === 'editar' && c.soloAlCrear}
                  onChange={(e) => { setV((x) => ({ ...x, [c.col]: e.target.value })); setErrores((er) => ({ ...er, [c.col]: undefined })); }} />
              )
            }
          </Campo>
        ))}
      </form>
    </Modal>
  );
}
