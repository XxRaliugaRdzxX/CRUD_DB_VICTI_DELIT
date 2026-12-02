import { Router } from 'express';
import { consultar } from '../db.js';
import { asincrono } from '../errores.js';

const r = Router();

/**
 * Todos los valores legibles que necesitan los formularios y filtros,
 * incluida la jerarquía bien jurídico > tipo > subtipo > modalidad
 * para los selects en cascada.
 */
r.get(
  '/',
  asincrono(async (_req, res) => {
    const [entidades, anios, trimestres, meses, bienes, tipos, subtipos, modalidades, sexos, rangos] = await Promise.all([
      consultar('SELECT clave_ent AS id, entidad AS nombre FROM ENTIDAD ORDER BY clave_ent'),
      consultar('SELECT id_anio AS id, anio AS nombre FROM ANIO ORDER BY anio'),
      consultar('SELECT id_trimestre AS id, trimestre AS nombre FROM TRIMESTRE ORDER BY id_trimestre'),
      consultar('SELECT id_mes AS id, mes AS nombre, id_trimestre FROM MES ORDER BY id_mes'),
      consultar('SELECT id_bien_juridico AS id, bien_juridico_afectado AS nombre FROM BIEN_JURIDICO_AFECTADO ORDER BY id_bien_juridico'),
      consultar('SELECT id_tipo_delito AS id, tipo_delito AS nombre, id_bien_juridico AS padre FROM TIPO_DELITO ORDER BY tipo_delito'),
      consultar('SELECT id_subtipo_delito AS id, subtipo_delito AS nombre, id_tipo_delito AS padre FROM SUBTIPO_DELITO ORDER BY subtipo_delito'),
      consultar('SELECT id_modalidad AS id, modalidad AS nombre, id_subtipo_delito AS padre FROM MODALIDAD ORDER BY modalidad'),
      consultar('SELECT id_sexo AS id, sexo AS nombre FROM SEXO ORDER BY id_sexo'),
      consultar('SELECT id_rango_edad AS id, rango_edad AS nombre FROM RANGO_EDAD ORDER BY id_rango_edad'),
    ]);
    res.json({ entidades, anios, trimestres, meses, bienes, tipos, subtipos, modalidades, sexos, rangos });
  }),
);

export default r;
