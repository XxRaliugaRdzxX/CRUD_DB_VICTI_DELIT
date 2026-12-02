/**
 * Constructor de consultas agregadas sobre las tablas de hechos.
 *
 * Las vistas consolidadas unen 13 tablas; para agregaciones sobre ~650 mil filas
 * es mucho más rápido unir solo las tablas que cada consulta necesita
 * (filtro o agrupación) y traducir los ids a nombres con los catálogos en memoria.
 */
import { consultar } from './db.js';
import { recordar } from './cache.js';

const HECHOS = {
  delitos: { tabla: 'DELITOS_POR_MES', valor: 'delitos_mes' },
  victimas: { tabla: 'VICTIMAS_POR_MES', valor: 'victimas_mes' },
};

/** Columna de cada dimensión y las tablas que hay que unir para alcanzarla. */
const DIMENSIONES = {
  mes: { col: 'f.id_mes', joins: [] },
  trimestre: { col: 'm.id_trimestre', joins: ['m'] },
  entidad: { col: 'p.clave_ent', joins: ['c', 'p'] },
  anio: { col: 'p.id_anio', joins: ['c', 'p'] },
  modalidad: { col: 'c.id_modalidad', joins: ['c'] },
  subtipo: { col: 'mo.id_subtipo_delito', joins: ['c', 'mo'] },
  tipo: { col: 'sd.id_tipo_delito', joins: ['c', 'mo', 'sd'] },
  bien: { col: 'td.id_bien_juridico', joins: ['c', 'mo', 'sd', 'td'] },
  sexo: { col: 'pv.id_sexo', joins: ['pv'], soloVictimas: true },
  edad: { col: 'pv.id_rango_edad', joins: ['pv'], soloVictimas: true },
};

const JOINS = {
  m: 'JOIN MES m ON m.id_mes = f.id_mes',
  c: 'JOIN CLASIFICACION_DELITO_ESTATAL c ON c.id_clasificacion_estatal = f.id_clasificacion_estatal',
  p: 'JOIN PERIODO_ENTIDAD p ON p.id_periodo_entidad = c.id_periodo_entidad',
  mo: 'JOIN MODALIDAD mo ON mo.id_modalidad = c.id_modalidad',
  sd: 'JOIN SUBTIPO_DELITO sd ON sd.id_subtipo_delito = mo.id_subtipo_delito',
  td: 'JOIN TIPO_DELITO td ON td.id_tipo_delito = sd.id_tipo_delito',
  pv: 'JOIN PERFIL_VICTIMA pv ON pv.id_perfil_victima = f.id_perfil_victima',
};
const ORDEN_JOINS = ['m', 'c', 'p', 'mo', 'sd', 'td', 'pv'];

/**
 * Suma la tabla de hechos `tipo` agrupando por `dimensiones` con `filtros`
 * ({ entidad, anio, tipo, bien, sexo, ... } con ids). Los filtros que no aplican
 * (sexo en delitos) se ignoran. Devuelve filas { <dim>: id, total }.
 */
export async function sumar(tipo, dimensiones = [], filtros = {}) {
  const h = HECHOS[tipo];
  const usados = new Set();
  const where = [];
  const params = [];
  for (const [dim, valor] of Object.entries(filtros)) {
    if (valor === null || valor === undefined) continue;
    if (dim === 'valor_min' || dim === 'valor_max') {
      where.push(`f.${h.valor} ${dim === 'valor_min' ? '>=' : '<='} ?`);
      params.push(valor);
      continue;
    }
    if (dim === 'sin_ceros') {
      if (valor) where.push(`f.${h.valor} > 0`);
      continue;
    }
    const d = DIMENSIONES[dim];
    if (!d || valor === null || valor === undefined) continue;
    if (d.soloVictimas && tipo !== 'victimas') continue;
    d.joins.forEach((j) => usados.add(j));
    where.push(`${d.col} = ?`);
    params.push(valor);
  }
  const select = dimensiones.map((dim) => {
    DIMENSIONES[dim].joins.forEach((j) => usados.add(j));
    return `${DIMENSIONES[dim].col} AS ${dim}`;
  });
  const joins = ORDEN_JOINS.filter((j) => usados.has(j)).map((j) => JOINS[j]);
  const sql = [
    `SELECT ${[...select, `SUM(f.${h.valor}) AS total`, 'COUNT(*) AS filas'].join(', ')}`,
    `FROM ${h.tabla} f`,
    ...joins,
    where.length ? `WHERE ${where.join(' AND ')}` : '',
    dimensiones.length ? `GROUP BY ${dimensiones.map((d) => DIMENSIONES[d].col).join(', ')}` : '',
  ].join(' ');
  const clave = `sumar:${tipo}:${dimensiones.join(',')}:${JSON.stringify(filtros)}`;
  const filas = await recordar(clave, () => consultar(sql, params));
  return filas.map((f) => ({ ...f, total: Number(f.total) || 0, filas: Number(f.filas) || 0 }));
}

/** Catálogos en memoria (id → nombre) para traducir los resultados agregados. */
export async function catalogos() {
  return recordar('catalogos', async () => {
    const [entidades, anios, meses, trimestres, bienes, tipos, subtipos, sexos, rangos] = await Promise.all([
      consultar('SELECT clave_ent AS id, entidad AS nombre FROM ENTIDAD'),
      consultar('SELECT id_anio AS id, anio AS nombre FROM ANIO'),
      consultar('SELECT id_mes AS id, mes AS nombre, id_trimestre FROM MES'),
      consultar('SELECT id_trimestre AS id, trimestre AS nombre FROM TRIMESTRE'),
      consultar('SELECT id_bien_juridico AS id, bien_juridico_afectado AS nombre FROM BIEN_JURIDICO_AFECTADO'),
      consultar('SELECT id_tipo_delito AS id, tipo_delito AS nombre, id_bien_juridico AS padre FROM TIPO_DELITO'),
      consultar('SELECT id_subtipo_delito AS id, subtipo_delito AS nombre, id_tipo_delito AS padre FROM SUBTIPO_DELITO'),
      consultar('SELECT id_sexo AS id, sexo AS nombre FROM SEXO'),
      consultar('SELECT id_rango_edad AS id, rango_edad AS nombre FROM RANGO_EDAD'),
    ]);
    const mapa = (lista) => new Map(lista.map((x) => [x.id, x]));
    return {
      entidades: mapa(entidades), anios: mapa(anios), meses: mapa(meses), trimestres: mapa(trimestres),
      bienes: mapa(bienes), tipos: mapa(tipos), subtipos: mapa(subtipos), sexos: mapa(sexos), rangos: mapa(rangos),
    };
  });
}

export const nombre = (mapa, id) => mapa.get(id)?.nombre ?? `#${id}`;
