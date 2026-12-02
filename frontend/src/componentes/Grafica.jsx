import { useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import { LineChart, BarChart, MapChart, TreemapChart, HeatmapChart, GraphChart, PieChart } from 'echarts/charts';
import {
  GridComponent, TooltipComponent, LegendComponent, VisualMapComponent, TitleComponent,
  MarkLineComponent, MarkPointComponent, GeoComponent, DataZoomComponent, GraphicComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { Download, ImageDown } from 'lucide-react';
import { TEMA_ECHARTS } from '../tema.js';
import { descargarCsv } from '../api.js';
import mexico from '../data/mexico.json';

echarts.use([
  LineChart, BarChart, MapChart, TreemapChart, HeatmapChart, GraphChart, PieChart,
  GridComponent, TooltipComponent, LegendComponent, VisualMapComponent, TitleComponent,
  MarkLineComponent, MarkPointComponent, GeoComponent, DataZoomComponent, GraphicComponent, CanvasRenderer,
]);
echarts.registerTheme('institucional', TEMA_ECHARTS);
echarts.registerMap('mexico', mexico);

/**
 * Contenedor de ECharts: se redimensiona con su contenedor y,
 * si se indica, ofrece exportar la gráfica a PNG y sus datos a CSV.
 */
export default function Grafica({ opcion, alto = 340, nombre, csv, onClick, className = '', etiqueta }) {
  const nodo = useRef(null);
  const instancia = useRef(null);
  const clickRef = useRef(onClick);
  clickRef.current = onClick;

  useEffect(() => {
    const chart = echarts.init(nodo.current, 'institucional', { renderer: 'canvas' });
    instancia.current = chart;
    chart.on('click', (p) => clickRef.current?.(p));
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(nodo.current);
    return () => {
      ro.disconnect();
      chart.dispose();
    };
  }, []);

  useEffect(() => {
    if (instancia.current && opcion) instancia.current.setOption(opcion, { notMerge: true });
  }, [opcion]);

  const exportarPng = () => {
    const url = instancia.current.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#FFFFFF' });
    const a = document.createElement('a');
    a.href = url;
    a.download = `${nombre || 'grafica'}.png`;
    a.click();
  };

  return (
    <div className={`grafica ${className}`}>
      {nombre && (
        <div className="grafica__acciones">
          <button type="button" className="boton-icono" onClick={exportarPng} title="Descargar imagen PNG" aria-label="Descargar gráfica como imagen PNG">
            <ImageDown size={16} />
          </button>
          {csv && (
            <button type="button" className="boton-icono" onClick={() => descargarCsv(nombre, csv)} title="Descargar datos CSV" aria-label="Descargar datos de la gráfica en CSV">
              <Download size={16} />
            </button>
          )}
        </div>
      )}
      <div ref={nodo} style={{ height: alto, width: '100%' }} role="img" aria-label={etiqueta || nombre || 'Gráfica'} />
    </div>
  );
}
