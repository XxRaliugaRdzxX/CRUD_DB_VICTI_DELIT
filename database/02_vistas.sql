-- =====================================================
-- Vistas consolidadas (solo lectura)
-- No modifican ninguna tabla del modelo: únicamente
-- reúnen los catálogos alrededor de cada tabla de hechos
-- para consultar y agregar sin repetir los JOIN.
-- =====================================================

USE victimas_delitos_mexico_2026;

-- Delitos: una fila por clasificación estatal y mes
CREATE OR REPLACE VIEW v_delitos_consolidado AS
SELECT
  d.id_delito_mes,
  d.delitos_mes,
  c.id_clasificacion_estatal,
  pe.id_periodo_entidad,
  e.clave_ent,
  e.entidad,
  a.id_anio,
  a.anio,
  t.id_trimestre,
  t.trimestre,
  m.id_mes,
  m.mes,
  bj.id_bien_juridico,
  bj.bien_juridico_afectado,
  td.id_tipo_delito,
  td.tipo_delito,
  sd.id_subtipo_delito,
  sd.subtipo_delito,
  mo.id_modalidad,
  mo.modalidad
FROM DELITOS_POR_MES d
JOIN CLASIFICACION_DELITO_ESTATAL c ON c.id_clasificacion_estatal = d.id_clasificacion_estatal
JOIN PERIODO_ENTIDAD pe            ON pe.id_periodo_entidad = c.id_periodo_entidad
JOIN ENTIDAD e                     ON e.clave_ent = pe.clave_ent
JOIN ANIO a                        ON a.id_anio = pe.id_anio
JOIN MES m                         ON m.id_mes = d.id_mes
JOIN TRIMESTRE t                   ON t.id_trimestre = m.id_trimestre
JOIN MODALIDAD mo                  ON mo.id_modalidad = c.id_modalidad
JOIN SUBTIPO_DELITO sd             ON sd.id_subtipo_delito = mo.id_subtipo_delito
JOIN TIPO_DELITO td                ON td.id_tipo_delito = sd.id_tipo_delito
JOIN BIEN_JURIDICO_AFECTADO bj     ON bj.id_bien_juridico = td.id_bien_juridico;

-- Víctimas: una fila por clasificación estatal, perfil de víctima y mes
CREATE OR REPLACE VIEW v_victimas_consolidado AS
SELECT
  v.id_victima_mes,
  v.victimas_mes,
  c.id_clasificacion_estatal,
  pe.id_periodo_entidad,
  e.clave_ent,
  e.entidad,
  a.id_anio,
  a.anio,
  t.id_trimestre,
  t.trimestre,
  m.id_mes,
  m.mes,
  bj.id_bien_juridico,
  bj.bien_juridico_afectado,
  td.id_tipo_delito,
  td.tipo_delito,
  sd.id_subtipo_delito,
  sd.subtipo_delito,
  mo.id_modalidad,
  mo.modalidad,
  pv.id_perfil_victima,
  s.id_sexo,
  s.sexo,
  r.id_rango_edad,
  r.rango_edad
FROM VICTIMAS_POR_MES v
JOIN CLASIFICACION_DELITO_ESTATAL c ON c.id_clasificacion_estatal = v.id_clasificacion_estatal
JOIN PERIODO_ENTIDAD pe            ON pe.id_periodo_entidad = c.id_periodo_entidad
JOIN ENTIDAD e                     ON e.clave_ent = pe.clave_ent
JOIN ANIO a                        ON a.id_anio = pe.id_anio
JOIN MES m                         ON m.id_mes = v.id_mes
JOIN TRIMESTRE t                   ON t.id_trimestre = m.id_trimestre
JOIN MODALIDAD mo                  ON mo.id_modalidad = c.id_modalidad
JOIN SUBTIPO_DELITO sd             ON sd.id_subtipo_delito = mo.id_subtipo_delito
JOIN TIPO_DELITO td                ON td.id_tipo_delito = sd.id_tipo_delito
JOIN BIEN_JURIDICO_AFECTADO bj     ON bj.id_bien_juridico = td.id_bien_juridico
JOIN PERFIL_VICTIMA pv             ON pv.id_perfil_victima = v.id_perfil_victima
JOIN SEXO s                        ON s.id_sexo = pv.id_sexo
JOIN RANGO_EDAD r                  ON r.id_rango_edad = pv.id_rango_edad;
