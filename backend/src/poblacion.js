/**
 * Población total por entidad federativa.
 * Fuente: INEGI, Censo de Población y Vivienda 2020 (total nacional 126,014,024).
 * Dato de referencia externo a la base: solo se usa para calcular tasas por
 * cada 100 mil habitantes y comparar entidades de distinto tamaño.
 */
export const POBLACION_2020 = {
  1: 1425607, 2: 3769020, 3: 798447, 4: 928363, 5: 3146771, 6: 731391, 7: 5543828, 8: 3741869,
  9: 9209944, 10: 1832650, 11: 6166934, 12: 3540685, 13: 3082841, 14: 8348151, 15: 16992418, 16: 4748846,
  17: 1971520, 18: 1235456, 19: 5784442, 20: 4132148, 21: 6583278, 22: 2368467, 23: 1857985, 24: 2822255,
  25: 3026943, 26: 2944840, 27: 2402598, 28: 3527735, 29: 1342977, 30: 8062579, 31: 2320898, 32: 1622138,
};

export const POBLACION_NACIONAL = Object.values(POBLACION_2020).reduce((a, b) => a + b, 0);

export const tasa = (valor, clave) => {
  const p = clave ? POBLACION_2020[clave] : POBLACION_NACIONAL;
  return p ? Math.round((valor / p) * 100000 * 10) / 10 : null;
};
