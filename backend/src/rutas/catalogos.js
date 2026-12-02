/**
 * CRUD genérico de catálogos y tablas puente.
 * Cada catálogo declara sus campos, sus llaves foráneas y qué tablas dependen de él;
 * antes de eliminar se cuentan los dependientes para avisar en lugar de mostrar un error SQL.
 */
import { Router } from 'express';
import { consultar } from '../db.js';
import { requiereSesion } from '../auth.js';
import { ErrorApp, asincrono, noEncontrado } from '../errores.js';
import { entero, texto } from '../validacion.js';

const fmt = (n) => Number(n).toLocaleString('es-MX');

export const CATALOGOS = {
  entidades: {
    titulo: 'Entidades federativas', tabla: 'ENTIDAD', pk: 'clave_ent', etiqueta: 'entidad', grupo: 'Tiempo y lugar',
    campos: [
      { col: 'clave_ent', etiqueta: 'Clave INEGI', tipo: 'entero', min: 1, max: 32, soloAlCrear: true },
      { col: 'entidad', etiqueta: 'Entidad', tipo: 'texto', max: 100 },
    ],
    dependientes: [{ tabla: 'PERIODO_ENTIDAD', col: 'clave_ent', nombre: 'periodos de entidad' }],
  },
  anios: {
    titulo: 'Años', tabla: 'ANIO', pk: 'id_anio', etiqueta: 'anio', grupo: 'Tiempo y lugar',
    campos: [{ col: 'anio', etiqueta: 'Año', tipo: 'entero', min: 2000, max: 2100 }],
    dependientes: [{ tabla: 'PERIODO_ENTIDAD', col: 'id_anio', nombre: 'periodos de entidad' }],
  },
  trimestres: {
    titulo: 'Trimestres', tabla: 'TRIMESTRE', pk: 'id_trimestre', etiqueta: 'trimestre', grupo: 'Tiempo y lugar',
    campos: [{ col: 'trimestre', etiqueta: 'Trimestre', tipo: 'texto', max: 30 }],
    dependientes: [{ tabla: 'MES', col: 'id_trimestre', nombre: 'meses' }],
  },
  meses: {
    titulo: 'Meses', tabla: 'MES', pk: 'id_mes', etiqueta: 'mes', grupo: 'Tiempo y lugar',
    campos: [
      { col: 'mes', etiqueta: 'Mes', tipo: 'texto', max: 20 },
      { col: 'id_trimestre', etiqueta: 'Trimestre', tipo: 'fk', catalogo: 'trimestres' },
    ],
    dependientes: [
      { tabla: 'DELITOS_POR_MES', col: 'id_mes', nombre: 'registros de delitos' },
      { tabla: 'VICTIMAS_POR_MES', col: 'id_mes', nombre: 'registros de víctimas' },
    ],
  },
  periodos: {
    titulo: 'Periodos por entidad', tabla: 'PERIODO_ENTIDAD', pk: 'id_periodo_entidad', etiqueta: null, grupo: 'Tablas puente', puente: true,
    campos: [
      { col: 'clave_ent', etiqueta: 'Entidad', tipo: 'fk', catalogo: 'entidades' },
      { col: 'id_anio', etiqueta: 'Año', tipo: 'fk', catalogo: 'anios' },
    ],
    dependientes: [{ tabla: 'CLASIFICACION_DELITO_ESTATAL', col: 'id_periodo_entidad', nombre: 'clasificaciones estatales' }],
  },
  bienes: {
    titulo: 'Bienes jurídicos afectados', tabla: 'BIEN_JURIDICO_AFECTADO', pk: 'id_bien_juridico', etiqueta: 'bien_juridico_afectado', grupo: 'Clasificación del delito',
    campos: [{ col: 'bien_juridico_afectado', etiqueta: 'Bien jurídico', tipo: 'texto', max: 150 }],
    dependientes: [{ tabla: 'TIPO_DELITO', col: 'id_bien_juridico', nombre: 'tipos de delito' }],
  },
  tipos: {
    titulo: 'Tipos de delito', tabla: 'TIPO_DELITO', pk: 'id_tipo_delito', etiqueta: 'tipo_delito', grupo: 'Clasificación del delito',
    campos: [
      { col: 'tipo_delito', etiqueta: 'Tipo de delito', tipo: 'texto', max: 150 },
      { col: 'id_bien_juridico', etiqueta: 'Bien jurídico', tipo: 'fk', catalogo: 'bienes' },
    ],
    dependientes: [{ tabla: 'SUBTIPO_DELITO', col: 'id_tipo_delito', nombre: 'subtipos de delito' }],
  },
  subtipos: {
    titulo: 'Subtipos de delito', tabla: 'SUBTIPO_DELITO', pk: 'id_subtipo_delito', etiqueta: 'subtipo_delito', grupo: 'Clasificación del delito',
    campos: [
      { col: 'subtipo_delito', etiqueta: 'Subtipo de delito', tipo: 'texto', max: 150 },
      { col: 'id_tipo_delito', etiqueta: 'Tipo de delito', tipo: 'fk', catalogo: 'tipos' },
    ],
    dependientes: [{ tabla: 'MODALIDAD', col: 'id_subtipo_delito', nombre: 'modalidades' }],
  },
  modalidades: {
    titulo: 'Modalidades', tabla: 'MODALIDAD', pk: 'id_modalidad', etiqueta: 'modalidad', grupo: 'Clasificación del delito',
    campos: [
      { col: 'modalidad', etiqueta: 'Modalidad', tipo: 'texto', max: 150 },
      { col: 'id_subtipo_delito', etiqueta: 'Subtipo de delito', tipo: 'fk', catalogo: 'subtipos' },
    ],
    dependientes: [{ tabla: 'CLASIFICACION_DELITO_ESTATAL', col: 'id_modalidad', nombre: 'clasificaciones estatales' }],
  },
  sexos: {
    titulo: 'Sexo', tabla: 'SEXO', pk: 'id_sexo', etiqueta: 'sexo', grupo: 'Perfil de la víctima',
    campos: [{ col: 'sexo', etiqueta: 'Sexo', tipo: 'texto', max: 30 }],
    dependientes: [{ tabla: 'PERFIL_VICTIMA', col: 'id_sexo', nombre: 'perfiles de víctima' }],
  },
  rangos: {
    titulo: 'Rangos de edad', tabla: 'RANGO_EDAD', pk: 'id_rango_edad', etiqueta: 'rango_edad', grupo: 'Perfil de la víctima',
    campos: [{ col: 'rango_edad', etiqueta: 'Rango de edad', tipo: 'texto', max: 40 }],
    dependientes: [{ tabla: 'PERFIL_VICTIMA', col: 'id_rango_edad', nombre: 'perfiles de víctima' }],
  },
  perfiles: {
    titulo: 'Perfiles de víctima', tabla: 'PERFIL_VICTIMA', pk: 'id_perfil_victima', etiqueta: null, grupo: 'Tablas puente', puente: true,
    campos: [
      { col: 'id_sexo', etiqueta: 'Sexo', tipo: 'fk', catalogo: 'sexos' },
      { col: 'id_rango_edad', etiqueta: 'Rango de edad', tipo: 'fk', catalogo: 'rangos' },
    ],
    dependientes: [{ tabla: 'VICTIMAS_POR_MES', col: 'id_perfil_victima', nombre: 'registros de víctimas' }],
  },
};

function obtenerCatalogo(nombre) {
  const cat = CATALOGOS[nombre];
  if (!cat) throw new ErrorApp(404, 'Ese catálogo no existe.');
  return cat;
}

/** SELECT con el nombre legible de cada llave foránea y el conteo de dependientes. */
function sqlListado(cat) {
  const cols = [`t.${cat.pk} AS id`];
  const joins = [];
  cat.campos.forEach((campo, i) => {
    if (campo.col !== cat.pk) cols.push(`t.${campo.col}`);
    if (campo.tipo === 'fk') {
      const padre = CATALOGOS[campo.catalogo];
      joins.push(`LEFT JOIN ${padre.tabla} p${i} ON p${i}.${padre.pk} = t.${campo.col}`);
      cols.push(`p${i}.${padre.etiqueta} AS ${campo.col}__nombre`);
    }
  });
  if (cat.pk === cat.campos[0]?.col) cols.push(`t.${cat.pk}`);
  const deps = cat.dependientes.map((d, i) => `(SELECT COUNT(*) FROM ${d.tabla} d${i} WHERE d${i}.${d.col} = t.${cat.pk})`);
  cols.push(`(${deps.join(' + ')}) AS dependientes`);
  return `SELECT ${cols.join(', ')} FROM ${cat.tabla} t ${joins.join(' ')}`;
}

async function describir(cat, id) {
  const [fila] = await consultar(`${sqlListado(cat)} WHERE t.${cat.pk} = ?`, [id]);
  if (!fila) throw noEncontrado(`El registro ${id} de ${cat.titulo.toLowerCase()}`);
  const nombre = cat.etiqueta
    ? fila[cat.etiqueta]
    : cat.campos.map((c) => fila[`${c.col}__nombre`]).join(' · ');
  return { fila, nombre };
}

function leerCampos(cat, body, esAlta) {
  const datos = {};
  for (const campo of cat.campos) {
    if (campo.soloAlCrear && !esAlta) continue;
    const v = body[campo.col];
    if (campo.tipo === 'texto') datos[campo.col] = texto(v, campo.etiqueta, { max: campo.max });
    else if (campo.tipo === 'entero') datos[campo.col] = entero(v, campo.etiqueta, { min: campo.min, max: campo.max });
    else datos[campo.col] = entero(v, campo.etiqueta, { min: 1 });
  }
  return datos;
}

/** Busca si la combinación única ya existe para dar un mensaje específico. */
async function verificarUnicidad(cat, datos, excluirId) {
  const unicos = cat.puente ? [cat.campos.map((c) => c.col)] : cat.campos.filter((c) => c.tipo !== 'fk').map((c) => [c.col]);
  // MODALIDAD es única por (subtipo, modalidad), no solo por nombre
  if (cat.tabla === 'MODALIDAD') unicos.splice(0, unicos.length, ['id_subtipo_delito', 'modalidad']);
  for (const grupo of unicos) {
    if (grupo.some((col) => datos[col] === undefined)) continue;
    const params = grupo.map((col) => datos[col]);
    let sql = `SELECT ${cat.pk} AS id FROM ${cat.tabla} WHERE ${grupo.map((col) => `${col} = ?`).join(' AND ')}`;
    if (excluirId !== undefined) {
      sql += ` AND ${cat.pk} <> ?`;
      params.push(excluirId);
    }
    const [fila] = await consultar(`${sql} LIMIT 1`, params);
    if (fila) {
      const etiquetas = grupo.map((col) => cat.campos.find((c) => c.col === col).etiqueta.toLowerCase()).join(' y ');
      throw new ErrorApp(409, `Ya existe un registro en «${cat.titulo}» con ese mismo valor de ${etiquetas}.`);
    }
  }
}

const r = Router();

/** Descripción de todos los catálogos (el frontend arma los formularios con esto). */
r.get('/', (_req, res) => {
  res.json(
    Object.entries(CATALOGOS).map(([clave, c]) => ({
      clave, titulo: c.titulo, grupo: c.grupo, puente: !!c.puente, pk: c.pk,
      campos: c.campos, dependientes: c.dependientes.map((d) => d.nombre),
    })),
  );
});

r.get(
  '/:catalogo',
  asincrono(async (req, res) => {
    const cat = obtenerCatalogo(req.params.catalogo);
    const filas = await consultar(`${sqlListado(cat)} ORDER BY t.${cat.pk}`);
    res.json({ filas });
  }),
);

r.post(
  '/:catalogo',
  requiereSesion,
  asincrono(async (req, res) => {
    const cat = obtenerCatalogo(req.params.catalogo);
    const datos = leerCampos(cat, req.body, true);
    if (cat.pk === 'clave_ent') {
      const [existe] = await consultar('SELECT clave_ent FROM ENTIDAD WHERE clave_ent = ?', [datos.clave_ent]);
      if (existe) throw new ErrorApp(409, `La clave INEGI ${datos.clave_ent} ya está asignada a otra entidad.`);
    }
    await verificarUnicidad(cat, datos);
    const cols = Object.keys(datos);
    const ins = await consultar(
      `INSERT INTO ${cat.tabla} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
      Object.values(datos),
    );
    const id = cat.pk === 'clave_ent' ? datos.clave_ent : ins.insertId;
    res.status(201).json(await describir(cat, id));
  }),
);

r.put(
  '/:catalogo/:id',
  requiereSesion,
  asincrono(async (req, res) => {
    const cat = obtenerCatalogo(req.params.catalogo);
    const id = entero(req.params.id, 'id', { min: 1 });
    await describir(cat, id);
    const datos = leerCampos(cat, req.body, false);
    await verificarUnicidad(cat, datos, id);
    await consultar(`UPDATE ${cat.tabla} SET ${Object.keys(datos).map((k) => `${k} = ?`).join(', ')} WHERE ${cat.pk} = ?`, [
      ...Object.values(datos), id,
    ]);
    res.json(await describir(cat, id));
  }),
);

r.delete(
  '/:catalogo/:id',
  requiereSesion,
  asincrono(async (req, res) => {
    const cat = obtenerCatalogo(req.params.catalogo);
    const id = entero(req.params.id, 'id', { min: 1 });
    const { nombre } = await describir(cat, id);
    const conteos = await Promise.all(
      cat.dependientes.map(async (d) => {
        const [{ n }] = await consultar(`SELECT COUNT(*) AS n FROM ${d.tabla} WHERE ${d.col} = ?`, [id]);
        return { ...d, n };
      }),
    );
    const usados = conteos.filter((d) => d.n > 0);
    if (usados.length) {
      const lista = usados.map((d) => `${fmt(d.n)} ${d.nombre}`).join(' y ');
      throw new ErrorApp(
        409,
        `No se puede eliminar «${nombre}» porque está en uso por ${lista}. Elimina o reasigna primero esos registros.`,
        { dependientes: usados.map(({ tabla, nombre: n2, n }) => ({ tabla, nombre: n2, n })) },
      );
    }
    await consultar(`DELETE FROM ${cat.tabla} WHERE ${cat.pk} = ?`, [id]);
    res.json({ eliminado: nombre });
  }),
);

export default r;
