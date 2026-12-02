import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { Esqueleto } from './ui.jsx';
import { fmt } from '../tema.js';

/**
 * Tabla con encabezados ordenables. `columnas`: [{ clave, titulo, orden?, num?, render? }].
 * El ordenamiento es controlado desde fuera (servidor o cliente).
 */
export default function Tabla({ columnas, filas, cargando, orden, dir, alOrdenar, claveFila, filaResaltada, vacio, leyenda }) {
  const icono = (c) => {
    if (!c.orden) return null;
    if (orden !== c.orden) return <ArrowUpDown size={14} aria-hidden="true" style={{ opacity: 0.45 }} />;
    return dir === 'asc' ? <ArrowUp size={14} aria-hidden="true" /> : <ArrowDown size={14} aria-hidden="true" />;
  };
  const ariaSort = (c) => (c.orden && orden === c.orden ? (dir === 'asc' ? 'ascending' : 'descending') : undefined);

  return (
    <div className={`tabla-contenedor ${cargando && filas?.length ? 'tabla-contenedor--cargando' : ''}`} aria-busy={cargando || undefined}>
      <table className="tabla">
        {leyenda && <caption className="solo-lectores">{leyenda}</caption>}
        <thead>
          <tr>
            {columnas.map((c) => (
              <th key={c.clave} className={c.num ? 'num' : c.clase} aria-sort={ariaSort(c)} scope="col">
                {c.orden ? (
                  <button type="button" onClick={() => alOrdenar(c.orden)}>
                    {c.titulo} {icono(c)}
                  </button>
                ) : (
                  <span>{c.titulo}</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cargando && !filas?.length
            ? Array.from({ length: 8 }, (_, i) => (
              <tr key={i}>
                {columnas.map((c) => (
                  <td key={c.clave}>
                    <Esqueleto alto={14} ancho={c.num ? 60 : `${60 + ((i * 7 + c.clave.length * 5) % 35)}%`} />
                  </td>
                ))}
              </tr>
            ))
            : filas?.map((f) => (
              <tr key={claveFila(f)} className={filaResaltada === claveFila(f) ? 'resaltado-fila' : undefined}>
                {columnas.map((c) => (
                  <td key={c.clave} className={c.num ? 'num' : c.clase}>
                    {c.render ? c.render(f) : f[c.clave]}
                  </td>
                ))}
              </tr>
            ))}
        </tbody>
      </table>
      {!cargando && !filas?.length && vacio}
    </div>
  );
}

export function Paginacion({ pagina, tamano, total, alCambiar, alCambiarTamano, cargando }) {
  const paginas = Math.max(1, Math.ceil(total / tamano));
  const desde = total ? (pagina - 1) * tamano + 1 : 0;
  const hasta = Math.min(total, pagina * tamano);
  return (
    <div className="tabla-pie">
      <span aria-live="polite">
        {cargando ? 'Cargando…' : `Mostrando ${fmt(desde)}–${fmt(hasta)} de ${fmt(total)} registros`}
      </span>
      <nav className="paginacion" aria-label="Paginación">
        {alCambiarTamano && (
          <label className="solo-lectores" htmlFor="tamano-pagina">
            Registros por página
          </label>
        )}
        {alCambiarTamano && (
          <select id="tamano-pagina" value={tamano} onChange={(e) => alCambiarTamano(Number(e.target.value))}>
            {[10, 20, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n} por página
              </option>
            ))}
          </select>
        )}
        <button type="button" className="boton-icono" onClick={() => alCambiar(1)} disabled={pagina <= 1} aria-label="Primera página">
          <ChevronsLeft size={16} />
        </button>
        <button type="button" className="boton-icono" onClick={() => alCambiar(pagina - 1)} disabled={pagina <= 1} aria-label="Página anterior">
          <ChevronLeft size={16} />
        </button>
        <span style={{ padding: '0 6px', whiteSpace: 'nowrap' }}>
          {fmt(pagina)} / {fmt(paginas)}
        </span>
        <button type="button" className="boton-icono" onClick={() => alCambiar(pagina + 1)} disabled={pagina >= paginas} aria-label="Página siguiente">
          <ChevronRight size={16} />
        </button>
        <button type="button" className="boton-icono" onClick={() => alCambiar(paginas)} disabled={pagina >= paginas} aria-label="Última página">
          <ChevronsRight size={16} />
        </button>
      </nav>
    </div>
  );
}
