/**
 * Resolución de las tablas puente.
 * El usuario elige valores legibles (entidad, año, modalidad, sexo, edad) y aquí
 * se busca la fila puente correspondiente; si no existe se crea dentro de la
 * misma transacción que el registro de hechos.
 */
import { ErrorApp } from './errores.js';

async function buscarOCrear(conn, { tabla, pk, columnas, valores, etiqueta }) {
  const where = columnas.map((c) => `${c} = ?`).join(' AND ');
  const [existentes] = await conn.query(`SELECT ${pk} AS id FROM ${tabla} WHERE ${where} FOR UPDATE`, valores);
  if (existentes.length) return { id: existentes[0].id, creado: false };
  try {
    const [res] = await conn.query(
      `INSERT INTO ${tabla} (${columnas.join(', ')}) VALUES (${columnas.map(() => '?').join(', ')})`,
      valores,
    );
    return { id: res.insertId, creado: true };
  } catch (err) {
    if (err.code === 'ER_NO_REFERENCED_ROW_2') {
      throw new ErrorApp(400, `No se pudo crear ${etiqueta}: alguno de los valores elegidos ya no existe en los catálogos.`);
    }
    throw err;
  }
}

export const resolverPeriodoEntidad = (conn, claveEnt, idAnio) =>
  buscarOCrear(conn, {
    tabla: 'PERIODO_ENTIDAD',
    pk: 'id_periodo_entidad',
    columnas: ['clave_ent', 'id_anio'],
    valores: [claveEnt, idAnio],
    etiqueta: 'el periodo de la entidad',
  });

export async function resolverClasificacion(conn, { clave_ent, id_anio, id_modalidad }) {
  const periodo = await resolverPeriodoEntidad(conn, clave_ent, id_anio);
  const clasif = await buscarOCrear(conn, {
    tabla: 'CLASIFICACION_DELITO_ESTATAL',
    pk: 'id_clasificacion_estatal',
    columnas: ['id_periodo_entidad', 'id_modalidad'],
    valores: [periodo.id, id_modalidad],
    etiqueta: 'la clasificación estatal',
  });
  return {
    id_clasificacion_estatal: clasif.id,
    puentesCreados: [periodo.creado && 'PERIODO_ENTIDAD', clasif.creado && 'CLASIFICACION_DELITO_ESTATAL'].filter(Boolean),
  };
}

export async function resolverPerfil(conn, { id_sexo, id_rango_edad }) {
  const perfil = await buscarOCrear(conn, {
    tabla: 'PERFIL_VICTIMA',
    pk: 'id_perfil_victima',
    columnas: ['id_sexo', 'id_rango_edad'],
    valores: [id_sexo, id_rango_edad],
    etiqueta: 'el perfil de la víctima',
  });
  return { id_perfil_victima: perfil.id, puentesCreados: perfil.creado ? ['PERFIL_VICTIMA'] : [] };
}
