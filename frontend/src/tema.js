/**
 * Paleta institucional y utilidades de color para la interfaz y las gráficas.
 * Los mismos valores están definidos como variables CSS en estilos.css.
 */
export const COLORES = {
  ciruela: '#430E35',
  carmesi: '#9D081F',
  terracota: '#B65A4F',
  durazno: '#F2C0AF',
  ocre: '#F6CE73',
  texto: '#2A1024',
  textoSuave: '#6E5563',
  borde: '#EEDFD8',
  fondo: '#FBF6F3',
};

/** Orden base de la paleta para series categóricas. */
const BASE = [COLORES.ciruela, COLORES.carmesi, COLORES.terracota, COLORES.ocre, COLORES.durazno];

const hexARgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgbAHex = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
export const mezclar = (a, b, t) => {
  const x = hexARgb(a);
  const y = hexARgb(b);
  return rgbAHex(x.map((v, i) => v + (y[i] - v) * t));
};

/**
 * n colores categóricos: con 5 o menos usa la paleta tal cual; con más,
 * genera tonos intermedios entre colores consecutivos de la misma paleta.
 */
export function paleta(n) {
  if (n <= BASE.length) return BASE.slice(0, n);
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const pos = (i / (n - 1)) * (BASE.length - 1);
    const k = Math.min(Math.floor(pos), BASE.length - 2);
    out.push(mezclar(BASE[k], BASE[k + 1], pos - k));
  }
  return out;
}

/** Escala secuencial (de menos a más) para mapas y mapas de calor. */
export const SECUENCIAL = ['#FDF3EE', COLORES.durazno, '#D98B78', COLORES.terracota, COLORES.carmesi, COLORES.ciruela];

/** Texto legible (oscuro o blanco) sobre un color de fondo, según luminancia relativa WCAG. */
export function textoSobre(hex) {
  const [r, g, b] = hexARgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const contrasteBlanco = 1.05 / (L + 0.05);
  const contrasteOscuro = (L + 0.05) / (0.0154 + 0.05); // #2A1024
  return contrasteBlanco >= contrasteOscuro ? '#FFFFFF' : COLORES.texto;
}

/** Tema de ECharts con la paleta, tipografía y estilos de tooltip de la app. */
export const TEMA_ECHARTS = {
  color: BASE,
  backgroundColor: 'transparent',
  textStyle: { fontFamily: "'Inter Variable', Inter, system-ui, sans-serif", color: COLORES.texto },
  title: { textStyle: { fontFamily: 'Poppins, sans-serif', color: COLORES.ciruela } },
  legend: { textStyle: { color: COLORES.textoSuave }, icon: 'roundRect', itemWidth: 12, itemHeight: 12 },
  tooltip: {
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderColor: COLORES.borde,
    borderWidth: 1,
    padding: [10, 14],
    textStyle: { color: COLORES.texto, fontSize: 13 },
    extraCssText: 'box-shadow: 0 12px 32px rgba(67,14,53,.16); border-radius: 12px;',
  },
  categoryAxis: {
    axisLine: { lineStyle: { color: COLORES.borde } },
    axisTick: { show: false },
    axisLabel: { color: COLORES.textoSuave },
    splitLine: { show: false },
  },
  valueAxis: {
    axisLine: { show: false },
    axisLabel: { color: COLORES.textoSuave },
    splitLine: { lineStyle: { color: '#F3E8E3', type: 'dashed' } },
  },
};

export const fmt = (n, dec = 0) =>
  n === null || n === undefined || Number.isNaN(n)
    ? '—'
    : Number(n).toLocaleString('es-MX', { minimumFractionDigits: dec, maximumFractionDigits: dec });

export const fmtCompacto = (n) =>
  n === null || n === undefined ? '—' : Number(n).toLocaleString('es-MX', { notation: 'compact', maximumFractionDigits: 1 });

export const pct = (n, dec = 1) => (n === null || n === undefined ? '—' : `${fmt(n, dec)} %`);
