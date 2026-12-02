/**
 * CRUD de las tablas de hechos (DELITOS_POR_MES y VICTIMAS_POR_MES).
 * Ambas comparten casi toda la lógica, así que se generan con la misma fábrica.
 */
import { Router } from 'express';
import { consultar, enTransaccion } from '../db.js';
import { requiereSesion } from '../auth.js';
import { ErrorApp, asincrono, noEncontrado } from '../errores.js';
import { entero, filtroEntero, paginacion } from '../validacion.js';
import { resolverClasificacion, resolverPerfil } from '../puentes.js';
import { sumar } from '../agregados.js';

const CONFIG = {
  delitos: {
    tabla: 'DELITOS_POR_MES',
    vista: 'v_delitos_consolidado',
    pk: 'id_delito_mes',
    valor: 'delitos_mes',
    nombreValor: 'Número de delitos',
    singular: 'El registro de delitos',
    conPerfil: false,
  },
  victimas: {
    tabla: 'VICTIMAS_POR_MES',
    vista: 'v_victimas_consolidado',
    pk: 'id_victima_mes',
    valor: 'victimas_mes',
    nombreValor: 'Número de víctimas',
    singular: 'El registro de víctimas',
    conPerfil: true,
  },
};

const COLUMNAS_LISTADO = [
  'clave_ent', 'entidad', 'id_anio', 'anio', 'id_trimestre', 'trimestre', 'id_mes', 'mes',
  'id_bien_juridico', 'bien_juridico_afectado', 'id_tipo_delito', 'tipo_delito',
  'id_subtipo_delito', 'subtipo_delito', 'id_modalidad', 'modalidad', 'id_clasificacion_estatal',
];

export function crearRutasHechos(tipo) {
  const c = CONFIG[tipo];
  const r = Router();
  const columnas = [c.pk, c.valor, ...COLUMNAS_LISTADO, ...(c.conPerfil ? ['id_perfil_victima', 'id_sexo', 'sexo', 'id_rango_edad', 'rango_edad'] : [])];

  const ordenables = {
    id: c.pk,
    entidad: 'entidad',
    anio: 'anio',
    mes: 'id_mes',
    bien: 'bien_juridico_afectado',
    tipo: 'tipo_delito',
    subtipo: 'subtipo_delito',
    modalidad: 'modalidad',
    valor: c.valor,
    ...(c.conPerfil ? { sexo: 'id_sexo', edad: 'id_rango_edad' } : {}),
  };

  function construirFiltros(q) {
    const cond = [];
    const params = [];
    const porId = {
      entidad: 'clave_ent', anio: 'id_anio', trimestre: 'id_trimestre', mes: 'id_mes', bien: 'id_bien_juridico',
      tipo: 'id_tipo_delito', subtipo: 'id_subtipo_delito', modalidad: 'id_modalidad',
      ...(c.conPerfil ? { sexo: 'id_sexo', edad: 'id_rango_edad' } : {}),
    };
    for (const [param, col] of Object.entries(porId)) {
      const v = filtroEntero(q[param]);
      if (v !== null) {
        cond.push(`${col} = ?`);
        params.push(v);
      }
    }
    const min = filtroEntero(q.min);
    if (min !== null) {
      cond.push(`${c.valor} >= ?`);
      params.push(min);
    }
    const max = filtroEntero(q.max);
    if (max !== null) {
      cond.push(`${c.valor} <= ?`);
      params.push(max);
    }
    if (q.sin_ceros === '1') cond.push(`${c.valor} > 0`);
    const busqueda = typeof q.q === 'string' ? q.q.trim().slice(0, 80) : '';
    if (busqueda) {
      const like = `%${busqueda.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
      const campos = ['entidad', 'tipo_delito', 'subtipo_delito', 'modalidad', 'bien_juridico_afectado', ...(c.conPerfil ? ['sexo', 'rango_edad'] : [])];
      cond.push(`(${campos.map((f) => `${f} LIKE ?`).join(' OR ')})`);
      params.push(...campos.map(() => like));
    }
    return { where: cond.length ? `WHERE ${cond.join(' AND ')}` : '', params };
  }

  // Listado con búsqueda, filtros, orden y paginación
  r.get(
    '/',
    asincrono(async (req, res) => {
      const { pagina, tamano, offset, ordenSql, orden, dir } = paginacion(req.query, ordenables, 'id');
      const { where, params } = construirFiltros(req.query);
      const conBusqueda = typeof req.query.q === 'string' && req.query.q.trim() !== '';

      // Filas: sin filtros y ordenando por folio o valor se usa un "deferred join":
      // primero se paginan solo las llaves en la tabla base y después se unen los catálogos.
      const filasPromesa =
        !where && (orden === 'id' || orden === 'valor')
          ? consultar(
            `SELECT ${columnas.map((col) => `v.${col}`).join(', ')}
             FROM (SELECT ${c.pk} FROM ${c.tabla} ORDER BY ${orden === 'id' ? c.pk : c.valor} ${dir}, ${c.pk} DESC LIMIT ? OFFSET ?) x
             JOIN ${c.vista} v ON v.${c.pk} = x.${c.pk}
             ORDER BY v.${ordenSql.split(' ')[0]} ${dir}, v.${c.pk} DESC`,
            [tamano, offset],
          )
          : consultar(`SELECT ${columnas.join(', ')} FROM ${c.vista} ${where} ORDER BY ${ordenSql}, ${c.pk} DESC LIMIT ? OFFSET ?`, [
            ...params, tamano, offset,
          ]);

      // Conteo: sin texto libre se usa el agregador con solo los JOIN necesarios (y caché)
      const conteoPromesa = conBusqueda
        ? consultar(`SELECT COUNT(*) AS filas, COALESCE(SUM(${c.valor}), 0) AS total FROM ${c.vista} ${where}`, params)
        : sumar(tipo, [], {
          entidad: filtroEntero(req.query.entidad), anio: filtroEntero(req.query.anio), trimestre: filtroEntero(req.query.trimestre),
          mes: filtroEntero(req.query.mes), bien: filtroEntero(req.query.bien), tipo: filtroEntero(req.query.tipo),
          subtipo: filtroEntero(req.query.subtipo), modalidad: filtroEntero(req.query.modalidad),
          sexo: c.conPerfil ? filtroEntero(req.query.sexo) : null, edad: c.conPerfil ? filtroEntero(req.query.edad) : null,
          valor_min: filtroEntero(req.query.min), valor_max: filtroEntero(req.query.max), sin_ceros: req.query.sin_ceros === '1',
        });
      const [filas, [conteo]] = await Promise.all([filasPromesa, conteoPromesa]);
      res.json({
        filas, total: Number(conteo?.filas ?? 0), suma: Number(conteo?.total ?? 0), pagina, tamano, orden, dir: dir.toLowerCase(),
      });
    }),
  );

  async function obtener(id) {
    const [fila] = await consultar(`SELECT ${columnas.join(', ')} FROM ${c.vista} WHERE ${c.pk} = ?`, [id]);
    if (!fila) throw noEncontrado(c.singular);
    return fila;
  }

  r.get(
    '/:id',
    asincrono(async (req, res) => {
      res.json(await obtener(entero(req.params.id, 'id', { min: 1 })));
    }),
  );

  /** Valida el cuerpo del formulario (valores legibles ya convertidos a sus claves de catálogo). */
  function leerCuerpo(body) {
    const datos = {
      clave_ent: entero(body.clave_ent, 'Entidad', { min: 1, max: 255 }),
      id_anio: entero(body.id_anio, 'Año', { min: 1 }),
      id_mes: entero(body.id_mes, 'Mes', { min: 1 }),
      id_modalidad: entero(body.id_modalidad, 'Modalidad', { min: 1 }),
      valor: entero(body[c.valor], c.nombreValor, { min: 0, max: 1000000 }),
    };
    if (c.conPerfil) {
      datos.id_sexo = entero(body.id_sexo, 'Sexo', { min: 1 });
      datos.id_rango_edad = entero(body.id_rango_edad, 'Rango de edad', { min: 1 });
    }
    return datos;
  }

  /** Resuelve las filas puente y devuelve las columnas reales de la tabla de hechos. */
  async function resolverClaves(conn, datos) {
    const clasif = await resolverClasificacion(conn, datos);
    const claves = { id_clasificacion_estatal: clasif.id_clasificacion_estatal, id_mes: datos.id_mes };
    let puentes = clasif.puentesCreados;
    if (c.conPerfil) {
      const perfil = await resolverPerfil(conn, datos);
      claves.id_perfil_victima = perfil.id_perfil_victima;
      puentes = [...puentes, ...perfil.puentesCreados];
    }
    return { claves, puentes };
  }

  async function buscarDuplicado(conn, claves, excluirId) {
    const cols = Object.keys(claves);
    const [filas] = await conn.query(
      `SELECT ${c.pk} AS id FROM ${c.tabla} WHERE ${cols.map((k) => `${k} = ?`).join(' AND ')}${excluirId ? ` AND ${c.pk} <> ?` : ''} LIMIT 1`,
      [...Object.values(claves), ...(excluirId ? [excluirId] : [])],
    );
    return filas[0]?.id;
  }

  const mensajeDuplicado = (id) =>
    new ErrorApp(
      409,
      `Ya existe un registro con esa misma combinación (folio ${id}). Edita ese registro en lugar de crear uno nuevo.`,
      { idExistente: id },
    );

  r.post(
    '/',
    requiereSesion,
    asincrono(async (req, res) => {
      const datos = leerCuerpo(req.body);
      const { id, puentes } = await enTransaccion(async (conn) => {
        const { claves, puentes: p } = await resolverClaves(conn, datos);
        const dup = await buscarDuplicado(conn, claves);
        if (dup) throw mensajeDuplicado(dup);
        const cols = [...Object.keys(claves), c.valor];
        const [ins] = await conn.query(
          `INSERT INTO ${c.tabla} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
          [...Object.values(claves), datos.valor],
        );
        return { id: ins.insertId, puentes: p };
      });
      res.status(201).json({ registro: await obtener(id), puentesCreados: puentes });
    }),
  );

  r.put(
    '/:id',
    requiereSesion,
    asincrono(async (req, res) => {
      const id = entero(req.params.id, 'id', { min: 1 });
      const datos = leerCuerpo(req.body);
      const puentes = await enTransaccion(async (conn) => {
        const [actual] = await conn.query(`SELECT ${c.pk} FROM ${c.tabla} WHERE ${c.pk} = ? FOR UPDATE`, [id]);
        if (!actual.length) throw noEncontrado(c.singular);
        const { claves, puentes: p } = await resolverClaves(conn, datos);
        const dup = await buscarDuplicado(conn, claves, id);
        if (dup) throw mensajeDuplicado(dup);
        const asignaciones = [...Object.keys(claves), c.valor].map((k) => `${k} = ?`).join(', ');
        await conn.query(`UPDATE ${c.tabla} SET ${asignaciones} WHERE ${c.pk} = ?`, [...Object.values(claves), datos.valor, id]);
        return p;
      });
      res.json({ registro: await obtener(id), puentesCreados: puentes });
    }),
  );

  r.delete(
    '/:id',
    requiereSesion,
    asincrono(async (req, res) => {
      const id = entero(req.params.id, 'id', { min: 1 });
      const registro = await obtener(id);
      await consultar(`DELETE FROM ${c.tabla} WHERE ${c.pk} = ?`, [id]);
      res.json({ eliminado: registro });
    }),
  );

  return r;
}
