/**
 * Metadatos del modelo leídos en vivo desde information_schema:
 * columnas, tipos, llaves, restricciones y número de filas de cada tabla.
 */
import { Router } from 'express';
import { consultar } from '../db.js';
import { asincrono } from '../errores.js';
import { recordar } from '../cache.js';

const r = Router();

const TABLAS = [
  'ENTIDAD', 'ANIO', 'TRIMESTRE', 'MES', 'PERIODO_ENTIDAD', 'BIEN_JURIDICO_AFECTADO', 'TIPO_DELITO', 'SUBTIPO_DELITO',
  'MODALIDAD', 'CLASIFICACION_DELITO_ESTATAL', 'SEXO', 'RANGO_EDAD', 'PERFIL_VICTIMA', 'DELITOS_POR_MES', 'VICTIMAS_POR_MES',
];

r.get(
  '/',
  asincrono(async (_req, res) => {
    const datos = await recordar('modelo', async () => {
      const esquema = process.env.DB_NAME || 'victimas_delitos_mexico_2026';
      const [columnas, restricciones, checks, vistas, ...conteos] = await Promise.all([
        consultar(
          `SELECT TABLE_NAME AS tabla, COLUMN_NAME AS columna, COLUMN_TYPE AS tipo, IS_NULLABLE AS nulo,
                  COLUMN_KEY AS llave, COLUMN_DEFAULT AS defecto, EXTRA AS extra, COLUMN_COMMENT AS comentario
           FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME, ORDINAL_POSITION`,
          [esquema],
        ),
        consultar(
          `SELECT k.TABLE_NAME AS tabla, k.CONSTRAINT_NAME AS nombre, t.CONSTRAINT_TYPE AS tipo,
                  GROUP_CONCAT(k.COLUMN_NAME ORDER BY k.ORDINAL_POSITION) AS columnas,
                  MAX(k.REFERENCED_TABLE_NAME) AS tabla_ref, GROUP_CONCAT(k.REFERENCED_COLUMN_NAME) AS columna_ref,
                  MAX(rc.UPDATE_RULE) AS al_actualizar, MAX(rc.DELETE_RULE) AS al_eliminar
           FROM information_schema.KEY_COLUMN_USAGE k
           JOIN information_schema.TABLE_CONSTRAINTS t
             ON t.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA AND t.TABLE_NAME = k.TABLE_NAME AND t.CONSTRAINT_NAME = k.CONSTRAINT_NAME
           LEFT JOIN information_schema.REFERENTIAL_CONSTRAINTS rc
             ON rc.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA AND rc.CONSTRAINT_NAME = k.CONSTRAINT_NAME
           WHERE k.TABLE_SCHEMA = ?
           GROUP BY k.TABLE_NAME, k.CONSTRAINT_NAME, t.CONSTRAINT_TYPE
           ORDER BY k.TABLE_NAME, FIELD(t.CONSTRAINT_TYPE, 'PRIMARY KEY', 'UNIQUE', 'FOREIGN KEY'), k.CONSTRAINT_NAME`,
          [esquema],
        ),
        consultar(
          `SELECT tc.TABLE_NAME AS tabla, cc.CONSTRAINT_NAME AS nombre, cc.CHECK_CLAUSE AS regla
           FROM information_schema.CHECK_CONSTRAINTS cc
           JOIN information_schema.TABLE_CONSTRAINTS tc
             ON tc.CONSTRAINT_SCHEMA = cc.CONSTRAINT_SCHEMA AND tc.CONSTRAINT_NAME = cc.CONSTRAINT_NAME
           WHERE cc.CONSTRAINT_SCHEMA = ?`,
          [esquema],
        ),
        consultar(`SELECT TABLE_NAME AS vista FROM information_schema.VIEWS WHERE TABLE_SCHEMA = ?`, [esquema]),
        ...TABLAS.map((t) => consultar(`SELECT COUNT(*) AS n FROM ${t}`)),
      ]);
      const filas = Object.fromEntries(TABLAS.map((t, i) => [t, conteos[i][0].n]));
      const tablas = TABLAS.map((t) => ({
        tabla: t,
        filas: filas[t],
        columnas: columnas.filter((c) => c.tabla === t),
        restricciones: [
          ...restricciones.filter((c) => c.tabla === t),
          ...checks.filter((c) => c.tabla === t).map((c) => ({ ...c, tipo: 'CHECK' })),
        ],
      }));
      return { tablas, vistas: vistas.map((v) => v.vista), total_filas: Object.values(filas).reduce((a, b) => a + b, 0) };
    });
    res.json(datos);
  }),
);

export default r;
