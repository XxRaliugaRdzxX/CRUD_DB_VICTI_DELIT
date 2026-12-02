import { useMemo, useState } from 'react';
import {
  Siren, Users, MapPin, Crosshair, TrendingUp, TrendingDown, Activity, Map as MapIcon, BarChart3, LayoutGrid,
  PersonStanding, CalendarRange, Grid3x3, FilterX, Info, ListOrdered,
} from 'lucide-react';
import { api, qs } from '../api.js';
import { useOpciones } from '../opciones.js';
import Grafica from '../componentes/Grafica.jsx';
import { Tarjeta, EsqueletoGrafica, ErrorCarga, Vacio, Campo, Esqueleto, useDatos } from '../componentes/ui.jsx';
import { COLORES, SECUENCIAL, paleta, fmt, fmtCompacto, pct, mezclar, textoSobre } from '../tema.js';

const FILTROS_VACIOS = { anio: '', entidad: '', tipo: '', sexo: '' };

const tooltipNum = (v) => fmt(v);

export default function Estadisticas() {
  const { opciones } = useOpciones();
  const [filtros, setFiltros] = useState(FILTROS_VACIOS);
  const [medida, setMedida] = useState('delitos'); // ranking/mapa: delitos | tasa
  const { datos: d, cargando, error, recargar } = useDatos((s) => api(`/estadisticas${qs(filtros)}`, { señal: s }), [qs(filtros)]);

  const poner = (k, v) => setFiltros((f) => ({ ...f, [k]: v }));
  const hayFiltros = Object.values(filtros).some(Boolean);
  const entidadNombre = opciones?.entidades.find((e) => String(e.id) === String(filtros.entidad))?.nombre;
  const sinDatos = d && d.kpis.total_delitos === 0 && d.kpis.total_victimas === 0;

  return (
    <div className="pagina">
      <div className="encabezado">
        <div>
          <h2>Tablero estadístico</h2>
          <p>
            Todas las cifras se calculan en la base de datos con consultas agregadas (<code>SUM … GROUP BY</code>). Los filtros actualizan
            todas las gráficas a la vez. Haz clic en el mapa o en el ranking para enfocar una entidad.
          </p>
        </div>
      </div>

      <form className="filtros filtros--pegajoso" aria-label="Filtros globales del tablero" onSubmit={(e) => e.preventDefault()}>
        <FiltroSelect etiqueta="Año" valor={filtros.anio} lista={opciones?.anios} alCambiar={(v) => poner('anio', v)} />
        <FiltroSelect etiqueta="Entidad" valor={filtros.entidad} lista={opciones?.entidades} alCambiar={(v) => poner('entidad', v)} todos="Todo el país" />
        <FiltroSelect etiqueta="Tipo de delito" valor={filtros.tipo} lista={opciones?.tipos} alCambiar={(v) => poner('tipo', v)} ancho />
        <FiltroSelect etiqueta="Sexo de la víctima" valor={filtros.sexo} lista={opciones?.sexos} alCambiar={(v) => poner('sexo', v)} />
        <div className="filtros__acciones">
          <button type="button" className="boton boton--secundario" onClick={() => poner('entidad', '22')} disabled={filtros.entidad === '22'}>
            <MapPin size={16} aria-hidden="true" /> Ver Querétaro
          </button>
          <button type="button" className="boton boton--fantasma" onClick={() => setFiltros(FILTROS_VACIOS)} disabled={!hayFiltros}>
            <FilterX size={16} aria-hidden="true" /> Limpiar
          </button>
        </div>
      </form>

      {filtros.sexo && (
        <div className="aviso-linea" style={{ marginBottom: 20 }}>
          <Info size={18} aria-hidden="true" />
          <span>El filtro de sexo solo aplica a las cifras de <strong>víctimas</strong>: los delitos no se registran por sexo.</span>
        </div>
      )}

      {error ? (
        <Tarjeta><ErrorCarga error={error} reintentar={recargar} /></Tarjeta>
      ) : (
        <>
          <Kpis d={d} cargando={cargando && !d} entidad={entidadNombre} />
          {sinDatos ? (
            <Tarjeta className="mt20"><Vacio mensaje="No hay registros para esta combinación de filtros." /></Tarjeta>
          ) : (
            <Graficas d={d} cargando={cargando} medida={medida} setMedida={setMedida} filtros={filtros} poner={poner} />
          )}
        </>
      )}
    </div>
  );
}

function FiltroSelect({ etiqueta, valor, lista, alCambiar, todos = 'Todos', ancho }) {
  return (
    <Campo etiqueta={etiqueta} className={ancho ? 'campo--ancho' : ''}>
      {(id) => (
        <select id={id} value={valor} onChange={(e) => alCambiar(e.target.value)} disabled={!lista}>
          <option value="">{todos}</option>
          {lista?.map((x) => (
            <option key={x.id} value={x.id}>{x.nombre}</option>
          ))}
        </select>
      )}
    </Campo>
  );
}

function Kpi({ icono: Icono, titulo, valor, nota, destacado, texto, acento, cargando }) {
  return (
    <div className={`kpi ${destacado ? 'kpi--destacado' : ''}`} style={acento}>
      <div className="kpi__cabeza">
        <span className="kpi__icono" aria-hidden="true"><Icono size={18} /></span>
        {titulo}
      </div>
      {cargando ? <Esqueleto alto={30} ancho="70%" /> : <div className={`kpi__valor ${texto ? 'kpi__valor--texto' : ''}`}>{valor}</div>}
      {cargando ? <Esqueleto alto={12} ancho="50%" /> : <div className="kpi__nota">{nota}</div>}
    </div>
  );
}

function Kpis({ d, cargando, entidad }) {
  const k = d?.kpis;
  const v = k?.variacion_mensual;
  const sube = v && v.porcentaje > 0;
  return (
    <div className="rejilla rejilla--kpi">
      <Kpi destacado icono={Siren} titulo="Total de delitos" cargando={cargando} valor={fmt(k?.total_delitos)}
        nota={k ? `${entidad || 'Nacional'} · ${fmt(k.promedio_mensual)} al mes en promedio` : ''} />
      <Kpi icono={Users} titulo="Total de víctimas" cargando={cargando} valor={fmt(k?.total_victimas)}
        nota={k?.tasa_delitos ? `${fmt(k.tasa_delitos, 1)} delitos por cada 100 mil hab.` : 'Personas afectadas'}
        acento={{ '--acento': COLORES.carmesi, '--acento-fondo': '#FDEEF0', '--acento-texto': COLORES.carmesi }} />
      <Kpi icono={MapPin} titulo="Entidad con más delitos" cargando={cargando} texto valor={k?.entidad_top?.entidad ?? '—'}
        nota={k?.entidad_top ? `${fmt(k.entidad_top.delitos)} delitos (ranking nacional)` : ''}
        acento={{ '--acento': COLORES.terracota, '--acento-fondo': '#F9ECE9', '--acento-texto': COLORES.terracota }} />
      <Kpi icono={Crosshair} titulo="Delito más frecuente" cargando={cargando} texto valor={k?.delito_top?.tipo ?? '—'}
        nota={k?.delito_top ? `${fmt(k.delito_top.delitos)} · ${pct((k.delito_top.delitos / k.total_delitos) * 100)} del total` : ''}
        acento={{ '--acento': COLORES.ocre, '--acento-fondo': '#FEF7E5', '--acento-texto': '#8A6510' }} />
      <Kpi icono={sube ? TrendingUp : TrendingDown} titulo="Variación mensual" cargando={cargando}
        valor={v ? <span className={sube ? 'tendencia-arriba' : 'tendencia-abajo'}>{sube ? '▲' : '▼'} {fmt(Math.abs(v.porcentaje), 1)} %</span> : '—'}
        nota={v ? `${v.mes} vs. ${v.mes_previo}: ${fmt(v.delitos)} vs. ${fmt(v.delitos_previo)} delitos` : 'Se necesitan al menos dos meses'}
        acento={{ '--acento': COLORES.durazno, '--acento-fondo': '#FDF3EE', '--acento-texto': COLORES.carmesi }} />
    </div>
  );
}

function Graficas({ d, cargando, medida, setMedida, filtros, poner }) {
  const opc = useMemo(() => (d ? construirOpciones(d, medida, filtros) : null), [d, medida, filtros]);
  const esq = (alto) => <EsqueletoGrafica alto={alto} />;
  const listo = opc && !(cargando && !d);
  const clickEntidad = (p) => {
    const e = d.entidades.find((x) => x.entidad === p.name);
    if (e) poner('entidad', String(e.clave_ent) === String(filtros.entidad) ? '' : String(e.clave_ent));
  };

  return (
    <>
      <Tarjeta className="mt20" titulo="Tendencia mensual" subtitulo="Delitos y víctimas registrados cada mes (corte: octubre de 2026)" icono={Activity}>
        {listo ? <Grafica opcion={opc.tendencia} alto={340} nombre="tendencia_mensual" csv={d.tendencia} etiqueta="Gráfica de área con la tendencia mensual de delitos y víctimas" /> : esq(340)}
      </Tarjeta>

      <div className="rejilla rejilla--2-1 mt20">
        <Tarjeta
          titulo="Mapa de México"
          subtitulo={medida === 'tasa' ? 'Delitos por cada 100 mil habitantes' : 'Delitos registrados por entidad'}
          icono={MapIcon}
        >
          <div className="pestanas" role="tablist" aria-label="Medida del mapa y ranking" style={{ margin: '0 0 8px', padding: 3, display: 'inline-flex' }}>
            <button type="button" role="tab" aria-selected={medida === 'delitos'} onClick={() => setMedida('delitos')}>Número de delitos</button>
            <button type="button" role="tab" aria-selected={medida === 'tasa'} onClick={() => setMedida('tasa')}>Tasa por 100 mil hab.</button>
          </div>
          {listo ? <Grafica opcion={opc.mapa} alto={460} onClick={clickEntidad} nombre="mapa_entidades" csv={d.entidades} etiqueta="Mapa coroplético de México por entidad" /> : esq(460)}
        </Tarjeta>
        <Tarjeta titulo="Ranking de entidades" subtitulo="Clic en una barra para filtrar" icono={BarChart3}>
          {listo ? <Grafica opcion={opc.ranking} alto={460} onClick={clickEntidad} nombre="ranking_entidades" csv={d.entidades} etiqueta="Barras horizontales con el ranking de entidades" /> : esq(460)}
        </Tarjeta>
      </div>

      <div className="rejilla rejilla--2-1 mt20">
        <Tarjeta titulo="¿Qué bienes jurídicos se afectan?" subtitulo="Bien jurídico › tipo › subtipo. Clic para profundizar." icono={LayoutGrid}>
          {listo ? <Grafica opcion={opc.treemap} alto={440} nombre="distribucion_bien_juridico" csv={d.tipos} etiqueta="Treemap de delitos por bien jurídico, tipo y subtipo" /> : esq(440)}
        </Tarjeta>
        <Tarjeta titulo="Delitos más frecuentes" subtitulo="Top 10 por número de delitos" icono={ListOrdered}>
          {listo ? <Grafica opcion={opc.topTipos} alto={440} nombre="top_tipos_delito" csv={d.tipos.slice(0, 10)} etiqueta="Barras con los diez tipos de delito más frecuentes" /> : esq(440)}
        </Tarjeta>
      </div>

      <div className="rejilla rejilla--2 mt20">
        <Tarjeta titulo="Pirámide de víctimas" subtitulo="Víctimas por sexo y rango de edad" icono={PersonStanding}>
          {listo ? <Grafica opcion={opc.piramide} alto={360} nombre="victimas_sexo_edad" csv={d.perfil} etiqueta="Pirámide de víctimas por sexo y rango de edad" /> : esq(360)}
          {listo && <NotaNoIdentificado perfil={d.perfil} />}
        </Tarjeta>
        <Tarjeta titulo="Comparativo por trimestre" subtitulo="Totales y promedio mensual de cada trimestre" icono={CalendarRange}>
          {listo ? <Grafica opcion={opc.trimestres} alto={360} nombre="comparativo_trimestres" csv={d.trimestres} etiqueta="Barras agrupadas de delitos y víctimas por trimestre" /> : esq(360)}
          {listo && d.trimestres.some((t) => t.meses_con_datos < 3) && (
            <p className="leyenda-nota">El cuarto trimestre solo incluye octubre; compáralo con la línea de promedio mensual.</p>
          )}
        </Tarjeta>
      </div>

      <Tarjeta className="mt20" titulo="Mapa de calor: entidad × mes" subtitulo="Delitos registrados en cada entidad por mes. Colores más oscuros indican más delitos." icono={Grid3x3}>
        {listo ? <Grafica opcion={opc.heatmap} alto={720} nombre="heatmap_entidad_mes" csv={d.heatmap} onClick={(p) => clickEntidad({ name: p.value && d.entidades.find((e) => e.clave_ent === p.data?.clave)?.entidad })} etiqueta="Mapa de calor de delitos por entidad y mes" /> : esq(720)}
      </Tarjeta>
    </>
  );
}

function NotaNoIdentificado({ perfil }) {
  const ni = perfil.filter((p) => p.sexo === 'No identificado').reduce((a, p) => a + p.victimas, 0);
  const total = perfil.reduce((a, p) => a + p.victimas, 0);
  if (!ni) return null;
  return <p className="leyenda-nota">Además, {fmt(ni)} víctimas ({pct((ni / total) * 100)}) tienen sexo no identificado y no aparecen en la pirámide.</p>;
}

/** Opciones de ECharts derivadas de la respuesta agregada de la API. */
function construirOpciones(d, medida, filtros) {
  const foco = filtros.entidad ? Number(filtros.entidad) : 22;
  const meses = d.tendencia.map((t) => t.mes);

  const tendencia = {
    tooltip: { trigger: 'axis', valueFormatter: tooltipNum },
    legend: { top: 0, right: 90 },
    grid: { left: 8, right: 16, top: 40, bottom: 8, containLabel: true },
    xAxis: { type: 'category', data: meses, boundaryGap: false },
    yAxis: { type: 'value', scale: true, axisLabel: { formatter: fmtCompacto } },
    series: [
      {
        name: 'Delitos', type: 'line', smooth: 0.35, symbolSize: 7, data: d.tendencia.map((t) => t.delitos),
        lineStyle: { width: 3, color: COLORES.carmesi }, itemStyle: { color: COLORES.carmesi },
        areaStyle: { origin: 'start', color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(157,8,31,.22)' }, { offset: 1, color: 'rgba(157,8,31,0)' }] } },
        markPoint: { symbolSize: 44, label: { formatter: (p) => fmtCompacto(p.value), fontSize: 10, color: '#fff' }, data: [{ type: 'max', name: 'Máximo' }], itemStyle: { color: COLORES.ciruela } },
      },
      {
        name: 'Víctimas', type: 'line', smooth: 0.35, symbolSize: 7, data: d.tendencia.map((t) => t.victimas),
        lineStyle: { width: 3, color: COLORES.ocre }, itemStyle: { color: '#E0B04A' },
        areaStyle: { origin: 'start', color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(246,206,115,.35)' }, { offset: 1, color: 'rgba(246,206,115,0)' }] } },
      },
    ],
  };

  const valorEnt = (e) => (medida === 'tasa' ? e.tasa_delitos : e.delitos);
  const valores = d.entidades.map(valorEnt);
  const mapa = {
    tooltip: {
      trigger: 'item',
      formatter: (p) => {
        const e = d.entidades.find((x) => x.entidad === p.name);
        if (!e) return p.name;
        return `<strong>${e.entidad}</strong><br/>Delitos: <b>${fmt(e.delitos)}</b><br/>Tasa: <b>${fmt(e.tasa_delitos, 1)}</b> por 100 mil hab.<br/>Víctimas: <b>${fmt(e.victimas)}</b>`;
      },
    },
    visualMap: {
      min: Math.min(...valores), max: Math.max(...valores), left: 8, bottom: 8, calculable: true, itemWidth: 12, itemHeight: 110,
      inRange: { color: SECUENCIAL }, text: ['Más', 'Menos'], textStyle: { color: COLORES.textoSuave },
      formatter: (v) => (medida === 'tasa' ? fmt(v, 0) : fmtCompacto(v)),
    },
    series: [{
      type: 'map', map: 'mexico', roam: true, scaleLimit: { min: 1, max: 6 }, zoom: 1.15, top: 10, bottom: 10, aspectScale: 0.95,
      itemStyle: { borderColor: '#fff', borderWidth: 0.8 },
      emphasis: { label: { show: true, color: COLORES.ciruela, fontWeight: 700 }, itemStyle: { areaColor: COLORES.ocre } },
      select: { disabled: true },
      data: d.entidades.map((e) => ({
        name: e.entidad, value: valorEnt(e),
        itemStyle: e.clave_ent === Number(filtros.entidad) ? { borderColor: COLORES.ocre, borderWidth: 2.5, shadowBlur: 10, shadowColor: 'rgba(246,206,115,.9)' } : undefined,
      })),
    }],
  };

  const orden = [...d.entidades].sort((a, b) => valorEnt(a) - valorEnt(b));
  const ranking = {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v) => (medida === 'tasa' ? `${fmt(v, 1)} por 100 mil` : fmt(v)) },
    grid: { left: 4, right: 52, top: 4, bottom: 4, containLabel: true },
    xAxis: { type: 'value', axisLabel: { show: false }, splitLine: { show: false } },
    yAxis: { type: 'category', data: orden.map((e) => abreviar(e.entidad)), axisLabel: { fontSize: 10.5, interval: 0 } },
    series: [{
      type: 'bar', barWidth: '68%',
      data: orden.map((e) => ({
        value: valorEnt(e),
        name: e.entidad,
        itemStyle: {
          color: e.clave_ent === foco ? COLORES.carmesi : e.clave_ent === Number(filtros.entidad) ? COLORES.ocre : mezclar(COLORES.durazno, COLORES.terracota, 0.35),
          borderRadius: [0, 6, 6, 0],
        },
      })),
      label: { show: true, position: 'right', fontSize: 10, color: COLORES.textoSuave, formatter: (p) => (medida === 'tasa' ? fmt(p.value, 0) : fmtCompacto(p.value)) },
    }],
  };

  const coloresBien = paleta(Math.max(d.jerarquia.length, 2));
  const treemap = {
    tooltip: {
      formatter: (p) => {
        const ruta = p.treePathInfo?.slice(1).map((x) => x.name).join(' › ');
        return `<strong>${ruta || p.name}</strong><br/>${fmt(p.value)} delitos (${pct((p.value / d.kpis.total_delitos) * 100)})`;
      },
    },
    series: [{
      type: 'treemap', roam: false, nodeClick: 'zoomToNode', leafDepth: 2, top: 4, left: 4, right: 4, bottom: 30,
      breadcrumb: { bottom: 0, itemStyle: { color: COLORES.ciruela, borderColor: COLORES.ciruela, textStyle: { color: '#fff' } } },
      label: { show: true, formatter: '{b}', fontSize: 12, overflow: 'truncate' },
      upperLabel: { show: true, height: 26, color: '#fff', fontWeight: 600, overflow: 'truncate' },
      itemStyle: { borderColor: '#fff', borderWidth: 2, gapWidth: 2, borderRadius: 6 },
      levels: [
        { itemStyle: { borderWidth: 0, gapWidth: 4 } },
        { itemStyle: { gapWidth: 2 } },
        { itemStyle: { gapWidth: 1 } },
      ],
      data: d.jerarquia.map((b, i) => {
        const base = coloresBien[i];
        const tono = (k, n) => mezclar(base, '#FFFFFF', Math.min(0.55, (k / Math.max(n, 1)) * 0.55));
        const txt = (c) => textoSobre(c);
        return {
          name: b.name, value: b.value,
          itemStyle: { color: base, borderColor: base },
          upperLabel: { color: txt(base) },
          children: b.children.map((t, k) => {
            const c = tono(k, b.children.length);
            return {
              name: t.name, value: t.value, itemStyle: { color: c, borderColor: base }, label: { color: txt(c) }, upperLabel: { color: txt(c) },
              children: t.children.map((sub, j) => {
                const cs = mezclar(c, '#FFFFFF', (j % 3) * 0.12);
                return { ...sub, itemStyle: { color: cs }, label: { color: txt(cs) } };
              }),
            };
          }),
        };
      }),
    }],
  };

  const top = d.tipos.slice(0, 10).reverse();
  const topTipos = {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: tooltipNum },
    legend: { top: 0, right: 80 },
    grid: { left: 12, right: 18, top: 34, bottom: 4, containLabel: true },
    xAxis: { type: 'value', axisLabel: { formatter: fmtCompacto } },
    yAxis: { type: 'category', data: top.map((t) => abreviar(t.tipo, 24)), axisLabel: { fontSize: 11 } },
    series: [
      { name: 'Delitos', type: 'bar', data: top.map((t) => t.delitos), itemStyle: { color: COLORES.ciruela, borderRadius: [0, 6, 6, 0] }, barGap: '15%' },
      { name: 'Víctimas', type: 'bar', data: top.map((t) => t.victimas), itemStyle: { color: COLORES.ocre, borderRadius: [0, 6, 6, 0] } },
    ],
  };

  const rangos = [...new Set(d.perfil.map((p) => p.id_rango_edad))].sort((a, b) => a - b);
  const nombreRango = (id) => d.perfil.find((p) => p.id_rango_edad === id)?.rango_edad;
  const valorPerfil = (sexo, r) => d.perfil.find((p) => p.sexo === sexo && p.id_rango_edad === r)?.victimas ?? 0;
  const maxPerfil = Math.ceil((Math.max(1, ...d.perfil.filter((p) => p.sexo !== 'No identificado').map((p) => p.victimas)) * 1.3) / 1000) * 1000;
  const piramide = {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v) => fmt(Math.abs(v)) },
    legend: { top: 0, right: 80 },
    grid: { left: 8, right: 16, top: 34, bottom: 8, containLabel: true },
    xAxis: { type: 'value', min: -maxPerfil, max: maxPerfil, axisLabel: { formatter: (v) => fmtCompacto(Math.abs(v)) } },
    yAxis: { type: 'category', data: rangos.map(nombreRango), axisLabel: { fontSize: 11.5 } },
    series: [
      { name: 'Hombre', type: 'bar', stack: 'p', data: rangos.map((r) => -valorPerfil('Hombre', r)), itemStyle: { color: COLORES.ciruela, borderRadius: [6, 0, 0, 6] }, label: { show: true, position: 'left', formatter: (p) => fmtCompacto(Math.abs(p.value)), color: COLORES.textoSuave, fontSize: 10.5 } },
      { name: 'Mujer', type: 'bar', stack: 'p', data: rangos.map((r) => valorPerfil('Mujer', r)), itemStyle: { color: COLORES.terracota, borderRadius: [0, 6, 6, 0] }, label: { show: true, position: 'right', formatter: (p) => fmtCompacto(p.value), color: COLORES.textoSuave, fontSize: 10.5 } },
    ],
  };

  const trimestres = {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: tooltipNum },
    legend: { top: 0, right: 80 },
    grid: { left: 8, right: 16, top: 40, bottom: 8, containLabel: true },
    xAxis: { type: 'category', data: d.trimestres.map((t) => `${t.trimestre.replace(' trimestre', '')}${t.meses_con_datos < 3 ? '*' : ''}`) },
    yAxis: { type: 'value', axisLabel: { formatter: fmtCompacto } },
    series: [
      { name: 'Delitos', type: 'bar', data: d.trimestres.map((t) => t.delitos), itemStyle: { color: COLORES.carmesi, borderRadius: [6, 6, 0, 0] }, barMaxWidth: 46 },
      { name: 'Víctimas', type: 'bar', data: d.trimestres.map((t) => t.victimas), itemStyle: { color: COLORES.durazno, borderRadius: [6, 6, 0, 0] }, barMaxWidth: 46 },
      { name: 'Promedio mensual de delitos', type: 'line', data: d.trimestres.map((t) => (t.meses_con_datos ? Math.round(t.delitos / t.meses_con_datos) : 0)), symbolSize: 9, lineStyle: { color: COLORES.ocre, width: 3 }, itemStyle: { color: COLORES.ocre, borderColor: COLORES.ciruela, borderWidth: 2 } },
    ],
  };

  const ents = [...d.entidades].sort((a, b) => a.entidad.localeCompare(b.entidad, 'es')).reverse();
  const idxEnt = new Map(ents.map((e, i) => [e.clave_ent, i]));
  const idxMes = new Map(d.meses.map((m, i) => [m.id_mes, i]));
  const valoresHm = d.heatmap.map((h) => h.delitos);
  const heatmap = {
    tooltip: { position: 'top', formatter: (p) => `<strong>${ents[p.value[1]].entidad}</strong><br/>${d.meses[p.value[0]].mes}: <b>${fmt(p.value[2])}</b> delitos` },
    grid: { left: 4, right: 16, top: 8, bottom: 64, containLabel: true },
    xAxis: { type: 'category', data: d.meses.map((m) => m.mes.slice(0, 3)), splitArea: { show: false }, position: 'top' },
    yAxis: {
      type: 'category', data: ents.map((e) => abreviar(e.entidad)),
      axisLabel: { fontSize: 11, formatter: (v) => v, rich: {} },
    },
    visualMap: {
      min: Math.min(...valoresHm), max: Math.max(...valoresHm), calculable: true, orient: 'horizontal', left: 'center', bottom: 4,
      itemWidth: 12, itemHeight: 220, inRange: { color: SECUENCIAL }, formatter: (v) => fmtCompacto(v), textStyle: { color: COLORES.textoSuave },
    },
    series: [{
      type: 'heatmap',
      data: d.heatmap.filter((h) => idxEnt.has(h.clave_ent) && idxMes.has(h.id_mes)).map((h) => ({ value: [idxMes.get(h.id_mes), idxEnt.get(h.clave_ent), h.delitos], clave: h.clave_ent })),
      itemStyle: { borderColor: '#fff', borderWidth: 2, borderRadius: 4 },
      emphasis: { itemStyle: { borderColor: COLORES.ocre, borderWidth: 2 } },
    }],
  };

  return { tendencia, mapa, ranking, treemap, topTipos, piramide, trimestres, heatmap };
}

function abreviar(nombre, max = 18) {
  const corto = nombre
    .replace('Veracruz de Ignacio de la Llave', 'Veracruz')
    .replace('Michoacán de Ocampo', 'Michoacán')
    .replace('Coahuila de Zaragoza', 'Coahuila');
  return corto.length > max ? `${corto.slice(0, max - 1)}…` : corto;
}
