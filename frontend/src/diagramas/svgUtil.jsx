import { ZoomIn, ZoomOut, Maximize2, ImageDown } from 'lucide-react';

/** Convierte un <svg> del DOM en PNG (2x) y lo descarga. */
export function exportarSvgPng(svg, ancho, alto, nombre) {
  const copia = svg.cloneNode(true);
  copia.setAttribute('width', ancho * 2);
  copia.setAttribute('height', alto * 2);
  const datos = new XMLSerializer().serializeToString(copia);
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = ancho * 2;
    c.height = alto * 2;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `${nombre}.png`;
    a.click();
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(datos)}`;
}

export function ControlesZoom({ setEscala, inicial, alExportar }) {
  return (
    <div style={{ display: 'flex', gap: 4 }}>
      <button type="button" className="boton-icono" onClick={() => setEscala((s) => Math.max(0.4, +(s - 0.1).toFixed(2)))} aria-label="Alejar" title="Alejar"><ZoomOut size={17} /></button>
      <button type="button" className="boton-icono" onClick={() => setEscala(inicial)} aria-label="Restablecer zoom" title="Restablecer"><Maximize2 size={16} /></button>
      <button type="button" className="boton-icono" onClick={() => setEscala((s) => Math.min(1.8, +(s + 0.1).toFixed(2)))} aria-label="Acercar" title="Acercar"><ZoomIn size={17} /></button>
      <button type="button" className="boton-icono" onClick={alExportar} aria-label="Descargar diagrama como PNG" title="Descargar PNG"><ImageDown size={17} /></button>
    </div>
  );
}
