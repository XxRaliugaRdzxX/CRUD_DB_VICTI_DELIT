import { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, ArrowRight, ChartNoAxesCombined, Network, Database, CalendarDays } from 'lucide-react';
import { api } from '../api.js';
import Grafica from '../componentes/Grafica.jsx';
import { EsqueletoGrafica, ErrorCarga, Esqueleto, Contador, useDatos } from '../componentes/ui.jsx';
import { COLORES, SECUENCIAL, fmt, fmtCompacto, pct } from '../tema.js';

/** Revela con una animación los elementos con la clase .revelar al entrar en pantalla. */
function useRevelar(dep) {
  const ref = useRef(null);
  useEffect(() => {
    const nodos = ref.current?.querySelectorAll('.revelar') ?? [];
    if (!('IntersectionObserver' in window)) {
      nodos.forEach((n) => n.classList.add('visible'));
      return undefined;
    }
    const obs = new IntersectionObserver(
      (entradas) => entradas.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('visible');
          obs.unobserve(e.target);
        }
      }),
      { threshold: 0.12 },
    );
    nodos.forEach((n) => obs.observe(n));
    return () => obs.disconnect();
  }, [dep]);
  return ref;
}

const comparar = (a, b, mayor = 'mayor', menor = 'menor') => (a >= b ? mayor : menor);

export default function Historia() {
  const { datos: h, error, recargar } = useDatos((s) => api('/historia?entidad=22', { señal: s }), []);
  const ref = useRevelar(h);
  const opc = useMemo(() => (h ? graficas(h) : null), [h]);

  if (error) return <div className="pagina"><ErrorCarga error={error} reintentar={recargar} /></div>;

  const r = h?.resumen;
  const n = h?.nacional;
  const capitulos = [
    ['donde', 'Dónde'], ['que', 'Qué'], ['cuando', 'Cuándo'], ['quien', 'A quién'], ['vida', 'La vida'], ['datos', 'Los datos'],
  ];

  return (
    <div className="pagina" ref={ref}>
      <section className="portada" aria-labelledby="portada-titulo">
        <span className="portada__etiqueta">
          <MapPin size={14} aria-hidden="true" /> Querétaro · enero a octubre de 2026
        </span>
        <h2 id="portada-titulo">
          Cada día de 2026, Querétaro registró en promedio <em>{r ? <Contador valor={r.delitos_por_dia} decimales={0} /> : '…'} delitos</em> del fuero común.
        </h2>
        <p className="portada__bajada">
          Detrás de cada cifra hay una persona, una familia, una colonia. Este recorrido usa los registros oficiales del Secretariado
          Ejecutivo del Sistema Nacional de Seguridad Pública para entender qué pasa en Querétaro y cómo se compara con el resto del país.
        </p>
        <div className="portada__cifras">
          <Cifra valor={r?.delitos} texto="delitos registrados" />
          <Cifra valor={r?.victimas} texto="víctimas registradas" />
          <Cifra valor={r?.tasa_delitos} decimales={0} texto="delitos por cada 100 mil habitantes" />
          <Cifra valor={r?.lugar_tasa} prefijo="#" texto="lugar nacional por tasa de delitos (de 32)" />
        </div>
      </section>

      <nav aria-label="Capítulos de la historia">
        <ol className="capitulos-indice">
          {capitulos.map(([id, t], i) => (
            <li key={id}><a href={`#${id}`}><b>{i + 1}</b>{t}</a></li>
          ))}
        </ol>
      </nav>

      {/* 1. Dónde */}
      <section className="capitulo revelar" id="donde" aria-labelledby="c1">
        <div className="capitulo__texto">
          <span className="capitulo__numero">Capítulo 1</span>
          <h3 id="c1">Un estado pequeño con una tasa alta</h3>
          {h ? (
            <>
              <p>
                En Querétaro vive el <strong>{pct(r.pct_poblacion)}</strong> de la población del país, pero ahí se registró el{' '}
                <strong>{pct(r.pct_del_pais)}</strong> de los delitos. Por número de delitos ocupa el <strong>lugar {r.lugar_absoluto}</strong> de 32.
              </p>
              <p>
                Al dividir entre su población la posición cambia: con <strong>{fmt(r.tasa_delitos, 1)}</strong> delitos por cada 100 mil
                habitantes sube al <strong>lugar {r.lugar_tasa}</strong>, {comparar(r.tasa_delitos, n.tasa_delitos, 'por encima', 'por debajo')} de la media nacional
                de {fmt(n.tasa_delitos, 1)}.
              </p>
              <div className="dato-clave">
                <strong>{r.tasa_delitos >= n.tasa_delitos ? '+' : ''}{fmt(((r.tasa_delitos - n.tasa_delitos) / n.tasa_delitos) * 100, 0)} %</strong>
                <span>de diferencia entre la tasa de Querétaro y la tasa nacional de delitos por habitante.</span>
              </div>
            </>
          ) : <TextoCargando />}
        </div>
        <Panel titulo="Delitos por cada 100 mil habitantes" nota="Pasa el cursor por el mapa para ver cada entidad. Querétaro tiene borde dorado.">
          {opc ? <Grafica opcion={opc.mapa} alto={480} nombre="historia_mapa_tasa" csv={h.mapa} etiqueta="Mapa de México con la tasa de delitos por entidad" /> : <EsqueletoGrafica alto={480} />}
        </Panel>
      </section>

      {/* 2. Qué */}
      <section className="capitulo capitulo--invertido revelar" id="que" aria-labelledby="c2">
        <div className="capitulo__texto">
          <span className="capitulo__numero">Capítulo 2</span>
          <h3 id="c2">El patrimonio, el blanco principal</h3>
          {h ? (
            <>
              <p>
                <strong>{pct(h.bienes[0].pct_local, 0)}</strong> de los delitos en Querétaro afectan a <strong>{h.bienes[0].bien.toLowerCase()}</strong>,
                {' '}{comparar(h.bienes[0].pct_local, h.bienes[0].pct_nacional, 'más', 'menos')} que en el país ({pct(h.bienes[0].pct_nacional, 0)}).
                El delito más frecuente es el <strong>{h.tipos[0].tipo.toLowerCase()}</strong>, con {fmt(h.tipos[0].delitos)} casos: uno de cada{' '}
                {fmt(r.delitos / h.tipos[0].delitos, 0)} delitos registrados.
              </p>
              <p>
                Le siguen {h.tipos.slice(1, 4).map((t) => t.tipo.toLowerCase()).join(', ')}. Los delitos contra la familia representan el{' '}
                {pct(h.bienes.find((b) => b.bien === 'La familia')?.pct_local ?? 0, 0)} del total.
              </p>
            </>
          ) : <TextoCargando />}
        </div>
        <Panel titulo="Querétaro vs. el país: ¿en qué se concentran los delitos?" nota="Porcentaje del total de delitos de cada territorio por bien jurídico afectado.">
          {opc ? <Grafica opcion={opc.bienes} alto={420} nombre="historia_bienes_juridicos" csv={h.bienes} etiqueta="Barras comparando el porcentaje de delitos por bien jurídico en Querétaro y el país" /> : <EsqueletoGrafica alto={420} />}
        </Panel>
      </section>

      {/* 3. Cuándo */}
      <section className="capitulo revelar" id="cuando" aria-labelledby="c3">
        <div className="capitulo__texto">
          <span className="capitulo__numero">Capítulo 3</span>
          <h3 id="c3">Un año sin respiro</h3>
          {h ? <TextoCuando h={h} /> : <TextoCargando />}
        </div>
        <Panel titulo="Delitos mensuales y su evolución" nota="Barras: delitos en Querétaro. Líneas: índice con base enero = 100 para comparar el ritmo con el país.">
          {opc ? <Grafica opcion={opc.evolucion} alto={400} nombre="historia_evolucion_mensual" csv={h.evolucion} etiqueta="Barras de delitos mensuales con líneas de índice" /> : <EsqueletoGrafica alto={400} />}
        </Panel>
      </section>

      {/* 4. A quién */}
      <section className="capitulo capitulo--invertido revelar" id="quien" aria-labelledby="c4">
        <div className="capitulo__texto">
          <span className="capitulo__numero">Capítulo 4</span>
          <h3 id="c4">Quiénes son las víctimas</h3>
          {h ? <TextoQuien h={h} /> : <TextoCargando />}
        </div>
        <div className="rejilla" style={{ gap: 16 }}>
          <Panel titulo="Víctimas por sexo y edad" nota="Hombres a la izquierda, mujeres a la derecha.">
            {opc ? <Grafica opcion={opc.piramide} alto={300} nombre="historia_piramide" csv={h.victimas.perfil} etiqueta="Pirámide de víctimas en Querétaro" /> : <EsqueletoGrafica alto={300} />}
          </Panel>
          <Panel titulo="¿Quién es víctima de cada delito?" nota="Proporción de víctimas por sexo en los delitos con más víctimas.">
            {opc ? <Grafica opcion={opc.porTipo} alto={320} nombre="historia_victimas_por_tipo" csv={h.victimas.por_tipo} etiqueta="Barras 100% de víctimas por sexo según tipo de delito" /> : <EsqueletoGrafica alto={320} />}
          </Panel>
        </div>
      </section>

      {/* 5. La vida */}
      <section className="capitulo revelar" id="vida" aria-labelledby="c5">
        <div className="capitulo__texto">
          <span className="capitulo__numero">Capítulo 5</span>
          <h3 id="c5">La vida: el indicador más grave</h3>
          {h ? (
            <>
              <p>
                De enero a octubre se registraron <strong>{fmt(h.vida.homicidios)} víctimas de homicidio</strong> en Querétaro
                {h.vida.feminicidios ? <> y <strong>{fmt(h.vida.feminicidios)} víctimas de feminicidio</strong></> : null}.
              </p>
              <p>
                Su tasa de homicidio, <strong>{fmt(h.vida.tasa_homicidio, 1)}</strong> por cada 100 mil habitantes, está{' '}
                {comparar(h.vida.tasa_homicidio, n.tasa_homicidio, 'por encima', 'por debajo')} de la nacional ({fmt(n.tasa_homicidio, 1)}).
                Comparado con sus vecinos, el contraste es claro: la región no es homogénea.
              </p>
              <Comparativa filas={h.comparables} campo="tasa_homicidio" />
            </>
          ) : <TextoCargando />}
        </div>
        <Panel titulo="Víctimas de homicidio por mes en Querétaro" nota="Incluye homicidio doloso y culposo en todas sus modalidades.">
          {opc ? <Grafica opcion={opc.homicidios} alto={400} nombre="historia_homicidios_mes" csv={h.vida.por_mes} etiqueta="Barras de víctimas de homicidio por mes" /> : <EsqueletoGrafica alto={400} />}
        </Panel>
      </section>

      {/* 6. Los datos */}
      <section className="cierre revelar" id="datos" aria-labelledby="c6">
        <div>
          <span className="capitulo__numero">Capítulo 6</span>
          <h3 id="c6">De la cifra a la decisión</h3>
          <p>
            Estas historias salen de una base de datos relacional de 15 tablas que normaliza dos conjuntos de datos abiertos del SESNSP:
            {' '}{h ? <><strong>{fmt(n.delitos)}</strong> delitos y <strong>{fmt(n.victimas)}</strong> víctimas</> : 'delitos y víctimas'} registrados en las 32 entidades.
          </p>
          <p>
            Consulta el tablero para explorar cualquier entidad, revisa cómo se diseñó el modelo de datos o administra los registros
            directamente desde el CRUD.
          </p>
          <p className="leyenda-nota">
            <CalendarDays size={13} aria-hidden="true" style={{ verticalAlign: -2 }} /> Datos de enero a octubre de 2026. Tasas calculadas con la
            población del Censo de Población y Vivienda 2020 (INEGI).
          </p>
        </div>
        <div className="cierre__acciones">
          <Link to="/estadisticas" className="boton boton--primario"><ChartNoAxesCombined size={17} aria-hidden="true" /> Explorar el tablero <ArrowRight size={16} aria-hidden="true" style={{ marginLeft: 'auto' }} /></Link>
          <Link to="/modelo" className="boton boton--secundario"><Network size={17} aria-hidden="true" /> Ver el modelo de datos <ArrowRight size={16} aria-hidden="true" style={{ marginLeft: 'auto' }} /></Link>
          <Link to="/delitos" className="boton boton--secundario"><Database size={17} aria-hidden="true" /> Administrar registros <ArrowRight size={16} aria-hidden="true" style={{ marginLeft: 'auto' }} /></Link>
        </div>
      </section>
    </div>
  );
}

function Cifra({ valor, texto, decimales = 0, prefijo = '' }) {
  return (
    <div className="cifra">
      <strong>{valor === undefined ? '…' : <>{prefijo}<Contador valor={valor} decimales={decimales} /></>}</strong>
      <span>{texto}</span>
    </div>
  );
}

function Panel({ titulo, nota, children }) {
  return (
    <figure className="tarjeta" style={{ margin: 0 }}>
      <figcaption className="tarjeta__cabecera" style={{ display: 'block', paddingRight: 92 }}>
        <h4 style={{ fontSize: 15.5 }}>{titulo}</h4>
        {nota && <p>{nota}</p>}
      </figcaption>
      <div className="tarjeta__cuerpo">{children}</div>
    </figure>
  );
}

function TextoCargando() {
  return (
    <div style={{ display: 'grid', gap: 10 }} aria-busy="true">
      {[100, 92, 96, 70].map((w, i) => <Esqueleto key={i} alto={16} ancho={`${w}%`} />)}
    </div>
  );
}

function TextoCuando({ h }) {
  const ev = h.evolucion;
  const max = ev.reduce((a, b) => (b.delitos > a.delitos ? b : a));
  const min = ev.reduce((a, b) => (b.delitos < a.delitos ? b : a));
  const ultimo = ev.at(-1);
  const prom = h.resumen.delitos / ev.length;
  return (
    <>
      <p>
        Mes con mes, la cifra se mantiene alrededor de <strong>{fmt(prom)}</strong> delitos. El mes más alto fue <strong>{max.mes.toLowerCase()}</strong>{' '}
        ({fmt(max.delitos)}) y el más bajo, {min.mes.toLowerCase()} ({fmt(min.delitos)}).
      </p>
      <p>
        Si enero vale 100, en {ultimo.mes.toLowerCase()} Querétaro llegó a <strong>{fmt(ultimo.indice_local, 1)}</strong> y el país a{' '}
        <strong>{fmt(ultimo.indice_nacional, 1)}</strong>: los delitos en Querétaro crecieron {comparar(ultimo.indice_local, ultimo.indice_nacional, 'más rápido', 'más despacio')} que
        en el resto del país.
      </p>
    </>
  );
}

function TextoQuien({ h }) {
  const v = h.victimas;
  const vf = v.por_tipo.find((t) => t.tipo === 'Violencia familiar');
  return (
    <>
      <p>
        De las {fmt(h.resumen.victimas)} víctimas registradas, el <strong>{pct(v.pct_hombres, 0)}</strong> son hombres y el{' '}
        <strong>{pct(v.pct_mujeres, 0)}</strong> mujeres (en el país, las mujeres son el {pct(h.nacional.pct_mujeres, 0)}). El resto no tiene sexo identificado.
      </p>
      {vf && (
        <p>
          El promedio oculta diferencias: en la <strong>violencia familiar</strong>, {pct((vf.Mujer / vf.total) * 100, 0)} de las víctimas son mujeres.
        </p>
      )}
      <div className="dato-clave">
        <strong>{fmtCompacto(v.menores)}</strong>
        <span>víctimas tenían menos de 18 años: {pct((v.menores / h.resumen.victimas) * 100)} del total.</span>
      </div>
    </>
  );
}

function Comparativa({ filas, campo }) {
  const max = Math.max(...filas.map((f) => f[campo] || 0));
  const ordenadas = [...filas].sort((a, b) => b[campo] - a[campo]);
  return (
    <div className="comparativa" style={{ marginTop: 18 }} role="list" aria-label="Tasa de homicidio por cada 100 mil habitantes en Querétaro y entidades vecinas">
      {ordenadas.map((f) => (
        <div key={f.clave_ent} role="listitem" className={`comparativa__fila ${f.es_foco ? 'comparativa__fila--foco' : ''}`}>
          <span>{f.entidad.replace(' de Ocampo', '')}</span>
          <span className="comparativa__barra" aria-hidden="true"><span style={{ width: `${(f[campo] / max) * 100}%` }} /></span>
          <span style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{fmt(f[campo], 1)}</span>
        </div>
      ))}
    </div>
  );
}

function graficas(h) {
  const tasas = h.mapa.map((e) => e.tasa_delitos);
  const mapa = {
    tooltip: {
      trigger: 'item',
      formatter: (p) => {
        const e = h.mapa.find((x) => x.entidad === p.name);
        return e ? `<strong>${e.entidad}</strong><br/>${fmt(e.tasa_delitos, 1)} delitos por 100 mil hab.<br/>${fmt(e.delitos)} delitos en total` : p.name;
      },
    },
    visualMap: { min: Math.min(...tasas), max: Math.max(...tasas), left: 8, bottom: 8, calculable: true, itemWidth: 12, itemHeight: 110, inRange: { color: SECUENCIAL }, text: ['Más', 'Menos'], formatter: (v) => fmt(v, 0) },
    series: [{
      type: 'map', map: 'mexico', roam: false, zoom: 1.15, aspectScale: 0.95, top: 10, bottom: 10, selectedMode: false,
      itemStyle: { borderColor: '#fff', borderWidth: 0.8 },
      emphasis: { label: { show: true, color: COLORES.ciruela, fontWeight: 700 }, itemStyle: { areaColor: COLORES.ocre } },
      data: h.mapa.map((e) => ({
        name: e.entidad, value: e.tasa_delitos,
        ...(e.clave_ent === h.entidad.clave_ent
          ? { itemStyle: { borderColor: COLORES.ocre, borderWidth: 3, shadowBlur: 14, shadowColor: 'rgba(246,206,115,1)' }, label: { show: true, formatter: 'Querétaro', color: '#fff', fontWeight: 700, fontSize: 12, textBorderColor: COLORES.ciruela, textBorderWidth: 3 } }
          : {}),
      })),
    }],
  };

  const bienes = [...h.bienes].reverse();
  const bienesOpc = {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v) => pct(v) },
    legend: { top: 0, right: 0 },
    grid: { left: 4, right: 40, top: 34, bottom: 4, containLabel: true },
    xAxis: { type: 'value', axisLabel: { formatter: (v) => `${v} %` } },
    yAxis: { type: 'category', data: bienes.map((b) => b.bien.replace(' (del fuero común)', '').replace('La vida y la Integridad corporal', 'Vida e integridad')), axisLabel: { fontSize: 11.5, width: 150, overflow: 'break' } },
    series: [
      { name: 'Querétaro', type: 'bar', data: bienes.map((b) => +b.pct_local.toFixed(1)), itemStyle: { color: COLORES.carmesi, borderRadius: [0, 6, 6, 0] }, label: { show: true, position: 'right', formatter: (p) => `${fmt(p.value, 1)}%`, fontSize: 10.5, color: COLORES.carmesi } },
      { name: 'Nacional', type: 'bar', data: bienes.map((b) => +b.pct_nacional.toFixed(1)), itemStyle: { color: COLORES.durazno, borderRadius: [0, 6, 6, 0] } },
    ],
  };

  const ev = h.evolucion;
  const evolucion = {
    tooltip: { trigger: 'axis', valueFormatter: (v) => fmt(v, v % 1 ? 1 : 0) },
    legend: { top: 0, left: 0 },
    grid: { left: 8, right: 8, top: 64, bottom: 8, containLabel: true },
    xAxis: { type: 'category', data: ev.map((e) => e.mes.slice(0, 3)) },
    yAxis: [
      { type: 'value', name: 'Delitos', axisLabel: { formatter: fmtCompacto }, nameTextStyle: { color: COLORES.textoSuave } },
      { type: 'value', name: 'Índice', min: (v) => Math.floor(v.min - 5), splitLine: { show: false }, nameTextStyle: { color: COLORES.textoSuave } },
    ],
    series: [
      { name: 'Delitos en Querétaro', type: 'bar', data: ev.map((e) => e.delitos), itemStyle: { color: COLORES.durazno, borderRadius: [6, 6, 0, 0] }, barMaxWidth: 34 },
      { name: 'Índice Querétaro', type: 'line', yAxisIndex: 1, smooth: 0.3, data: ev.map((e) => e.indice_local), lineStyle: { width: 3, color: COLORES.carmesi }, itemStyle: { color: COLORES.carmesi }, symbolSize: 7 },
      { name: 'Índice nacional', type: 'line', yAxisIndex: 1, smooth: 0.3, data: ev.map((e) => e.indice_nacional), lineStyle: { width: 3, type: 'dashed', color: COLORES.ciruela }, itemStyle: { color: COLORES.ciruela }, symbolSize: 7 },
    ],
  };

  const p = h.victimas.perfil;
  const rangos = [...new Set(p.map((x) => x.id_rango_edad))].sort((a, b) => a - b);
  const val = (s, r) => p.find((x) => x.sexo === s && x.id_rango_edad === r)?.victimas ?? 0;
  const maxP = Math.ceil((Math.max(1, ...p.filter((x) => x.sexo !== 'No identificado').map((x) => x.victimas)) * 1.1) / 100) * 100;
  const piramide = {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v) => fmt(Math.abs(v)) },
    legend: { top: 0, right: 0 },
    grid: { left: 8, right: 8, top: 32, bottom: 4, containLabel: true },
    xAxis: { type: 'value', min: -maxP, max: maxP, axisLabel: { formatter: (v) => fmtCompacto(Math.abs(v)) } },
    yAxis: { type: 'category', data: rangos.map((r) => p.find((x) => x.id_rango_edad === r).rango_edad), axisLabel: { fontSize: 11 } },
    series: [
      { name: 'Hombre', type: 'bar', stack: 's', data: rangos.map((r) => -val('Hombre', r)), itemStyle: { color: COLORES.ciruela, borderRadius: [6, 0, 0, 6] } },
      { name: 'Mujer', type: 'bar', stack: 's', data: rangos.map((r) => val('Mujer', r)), itemStyle: { color: COLORES.terracota, borderRadius: [0, 6, 6, 0] } },
    ],
  };

  const pt = [...h.victimas.por_tipo].reverse();
  const porcentaje = (t, s) => +((t[s] / t.total) * 100).toFixed(1);
  const porTipo = {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v) => pct(v) },
    legend: { top: 0, right: 0 },
    grid: { left: 4, right: 12, top: 32, bottom: 4, containLabel: true },
    xAxis: { type: 'value', max: 100, axisLabel: { formatter: '{value} %' } },
    yAxis: { type: 'category', data: pt.map((t) => (t.tipo.length > 24 ? `${t.tipo.slice(0, 23)}…` : t.tipo)), axisLabel: { fontSize: 11 } },
    series: [
      ['Hombre', COLORES.ciruela], ['Mujer', COLORES.terracota], ['No identificado', COLORES.durazno],
    ].map(([s, color], i) => ({
      name: s, type: 'bar', stack: 't', data: pt.map((t) => porcentaje(t, s)), itemStyle: { color, borderRadius: i === 2 ? [0, 6, 6, 0] : 0 },
      label: { show: s !== 'No identificado', formatter: (q) => (q.value >= 12 ? `${Math.round(q.value)}%` : ''), color: '#fff', fontSize: 10.5 },
    })),
  };

  const hm = h.vida.por_mes;
  const homicidios = {
    tooltip: { trigger: 'axis', valueFormatter: (v) => `${fmt(v)} víctimas` },
    grid: { left: 8, right: 8, top: 24, bottom: 8, containLabel: true },
    xAxis: { type: 'category', data: hm.map((m) => m.mes.slice(0, 3)) },
    yAxis: { type: 'value' },
    series: [{
      type: 'bar', data: hm.map((m) => m.victimas), barMaxWidth: 38,
      itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: COLORES.carmesi }, { offset: 1, color: COLORES.ciruela }] }, borderRadius: [8, 8, 0, 0] },
      label: { show: true, position: 'top', color: COLORES.ciruela, fontWeight: 600 },
      markLine: { symbol: 'none', lineStyle: { color: COLORES.ocre, width: 2, type: 'dashed' }, label: { formatter: (q) => `Promedio ${fmt(q.value, 0)}`, color: COLORES.textoSuave, position: 'insideEndTop' }, data: [{ type: 'average' }] },
    }],
  };

  return { mapa, bienes: bienesOpc, evolucion, piramide, porTipo, homicidios };
}
