import { useEffect, useId, useRef, useState } from 'react';
import { X, Inbox, AlertTriangle, Loader2 } from 'lucide-react';

/** Hook de carga de datos con estados de carga y error; `deps` controla cuándo recargar. */
export function useDatos(cargar, deps) {
  const [estado, setEstado] = useState({ datos: null, cargando: true, error: null });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    setEstado((e) => ({ ...e, cargando: true, error: null }));
    cargar(ctrl.signal)
      .then((datos) => setEstado({ datos, cargando: false, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') setEstado((e) => ({ ...e, cargando: false, error }));
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);
  return { ...estado, recargar: () => setVersion((v) => v + 1) };
}

export function Tarjeta({ titulo, subtitulo, icono: Icono, acciones, children, className = '', id }) {
  return (
    <section className={`tarjeta ${className}`} id={id} aria-labelledby={titulo ? `${id || titulo}-t` : undefined}>
      {(titulo || acciones) && (
        <header className="tarjeta__cabecera">
          <div className="tarjeta__titulos">
            {Icono && (
              <span className="tarjeta__icono" aria-hidden="true">
                <Icono size={18} />
              </span>
            )}
            <div>
              {titulo && <h2 id={`${id || titulo}-t`}>{titulo}</h2>}
              {subtitulo && <p>{subtitulo}</p>}
            </div>
          </div>
          {acciones && <div className="tarjeta__acciones">{acciones}</div>}
        </header>
      )}
      <div className="tarjeta__cuerpo">{children}</div>
    </section>
  );
}

export function Esqueleto({ alto = 16, ancho = '100%', radio = 8, className = '' }) {
  return <span className={`esqueleto ${className}`} style={{ height: alto, width: ancho, borderRadius: radio }} aria-hidden="true" />;
}

export function EsqueletoGrafica({ alto = 320 }) {
  return (
    <div className="esqueleto-grafica" style={{ height: alto }} aria-busy="true" aria-label="Cargando gráfica">
      {[62, 80, 45, 92, 70, 55, 85, 40].map((h, i) => (
        <span key={i} className="esqueleto" style={{ height: `${h}%` }} />
      ))}
    </div>
  );
}

export function Vacio({ titulo = 'Sin resultados', mensaje = 'No hay datos para los filtros seleccionados.', accion }) {
  return (
    <div className="vacio" role="status">
      <span className="vacio__icono" aria-hidden="true">
        <Inbox size={28} />
      </span>
      <strong>{titulo}</strong>
      <p>{mensaje}</p>
      {accion}
    </div>
  );
}

export function ErrorCarga({ error, reintentar }) {
  return (
    <div className="vacio vacio--error" role="alert">
      <span className="vacio__icono" aria-hidden="true">
        <AlertTriangle size={28} />
      </span>
      <strong>No se pudo cargar la información</strong>
      <p>{error?.message}</p>
      {reintentar && (
        <button type="button" className="boton boton--secundario" onClick={reintentar}>
          Reintentar
        </button>
      )}
    </div>
  );
}

export function Girador({ size = 16 }) {
  return <Loader2 size={size} className="girando" aria-hidden="true" />;
}

/** Diálogo modal accesible: atrapa el foco, cierra con Escape y devuelve el foco al cerrar. */
export function Modal({ abierto, alCerrar, titulo, descripcion, children, pie, ancho = 560, rol = 'dialog' }) {
  const ref = useRef(null);
  const idTitulo = useId();
  useEffect(() => {
    if (!abierto) return undefined;
    const previo = document.activeElement;
    const nodo = ref.current;
    const enfocables = () => nodo.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    const primero = [...enfocables()].find((el) => !el.classList.contains('modal__cerrar')) || enfocables()[0];
    setTimeout(() => primero?.focus(), 30);
    const tecla = (e) => {
      if (e.key === 'Escape') alCerrar();
      if (e.key === 'Tab') {
        const els = [...enfocables()].filter((el) => !el.disabled);
        if (!els.length) return;
        const [a, z] = [els[0], els.at(-1)];
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault();
          z.focus();
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault();
          a.focus();
        }
      }
    };
    document.addEventListener('keydown', tecla);
    document.body.classList.add('sin-scroll');
    return () => {
      document.removeEventListener('keydown', tecla);
      document.body.classList.remove('sin-scroll');
      previo?.focus?.();
    };
  }, [abierto, alCerrar]);

  if (!abierto) return null;
  return (
    <div className="modal-fondo" onMouseDown={(e) => e.target === e.currentTarget && alCerrar()}>
      <div className="modal" role={rol} aria-modal="true" aria-labelledby={idTitulo} ref={ref} style={{ maxWidth: ancho }}>
        <header className="modal__cabecera">
          <div>
            <h2 id={idTitulo}>{titulo}</h2>
            {descripcion && <p>{descripcion}</p>}
          </div>
          <button type="button" className="boton-icono modal__cerrar" onClick={alCerrar} aria-label="Cerrar">
            <X size={18} />
          </button>
        </header>
        <div className="modal__cuerpo">{children}</div>
        {pie && <footer className="modal__pie">{pie}</footer>}
      </div>
    </div>
  );
}

/** Confirmación visual antes de una acción destructiva. */
export function Confirmar({ abierto, alCerrar, alConfirmar, titulo, children, textoConfirmar = 'Eliminar', ocupado }) {
  return (
    <Modal
      abierto={abierto}
      alCerrar={ocupado ? () => {} : alCerrar}
      titulo={titulo}
      rol="alertdialog"
      ancho={480}
      pie={
        <>
          <button type="button" className="boton boton--secundario" onClick={alCerrar} disabled={ocupado}>
            Cancelar
          </button>
          <button type="button" className="boton boton--peligro" onClick={alConfirmar} disabled={ocupado}>
            {ocupado && <Girador />} {textoConfirmar}
          </button>
        </>
      }
    >
      <div className="confirmar">
        <span className="confirmar__icono" aria-hidden="true">
          <AlertTriangle size={26} />
        </span>
        <div>{children}</div>
      </div>
    </Modal>
  );
}

/** Campo de formulario con etiqueta, ayuda y mensaje de error asociados. */
export function Campo({ etiqueta, error, ayuda, children, requerido, id, className = '' }) {
  const autoId = useId();
  const idCampo = id || autoId;
  return (
    <div className={`campo ${error ? 'campo--error' : ''} ${className}`}>
      <label htmlFor={idCampo}>
        {etiqueta} {requerido && <span className="campo__req" aria-hidden="true">*</span>}
      </label>
      {children(idCampo, { 'aria-invalid': !!error, 'aria-describedby': error || ayuda ? `${idCampo}-msg` : undefined, required: requerido })}
      {(error || ayuda) && (
        <small id={`${idCampo}-msg`} className={error ? 'campo__error' : 'campo__ayuda'}>
          {error || ayuda}
        </small>
      )}
    </div>
  );
}

/** Número que sube animado hasta su valor (respeta prefers-reduced-motion). */
export function Contador({ valor, decimales = 0, duracion = 1100 }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (valor === null || valor === undefined) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setV(valor);
      return undefined;
    }
    let raf;
    const inicio = performance.now();
    const paso = (t) => {
      const p = Math.min(1, (t - inicio) / duracion);
      setV(valor * (1 - (1 - p) ** 3));
      if (p < 1) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [valor, duracion]);
  return <>{Number(v).toLocaleString('es-MX', { minimumFractionDigits: decimales, maximumFractionDigits: decimales })}</>;
}
