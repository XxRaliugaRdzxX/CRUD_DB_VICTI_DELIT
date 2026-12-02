/**
 * Descripción conceptual del modelo (entidades, grupos y relaciones)
 * usada por los diagramas y las fichas de la sección «Modelo de datos».
 */
import { COLORES } from '../tema.js';

export const GRUPOS = {
  tiempo: { nombre: 'Tiempo y lugar', color: COLORES.ciruela },
  delito: { nombre: 'Clasificación del delito', color: COLORES.carmesi },
  perfil: { nombre: 'Perfil de la víctima', color: COLORES.terracota },
  puente: { nombre: 'Tablas puente', color: '#7A4A68' },
  hechos: { nombre: 'Hechos mensuales', color: '#C99A2E' },
};

export const ENTIDADES = {
  ENTIDAD: { grupo: 'tiempo', atributos: ['clave_ent', 'entidad'], pk: 'clave_ent', desc: 'Las 32 entidades federativas. Usa la clave oficial del INEGI como llave natural, validada con CHECK entre 1 y 32.' },
  ANIO: { grupo: 'tiempo', atributos: ['id_anio', 'anio'], pk: 'id_anio', desc: 'Año del registro. Se separa para que el modelo admita varios años sin cambiar la estructura.' },
  TRIMESTRE: { grupo: 'tiempo', atributos: ['id_trimestre', 'trimestre'], pk: 'id_trimestre', desc: 'Agrupa los meses en cuatro trimestres para análisis comparativo.' },
  MES: { grupo: 'tiempo', atributos: ['id_mes', 'mes', 'id_trimestre'], pk: 'id_mes', desc: 'Los 12 meses. En el dataset original eran 12 columnas; al normalizar se convierten en filas (formato largo).' },
  PERIODO_ENTIDAD: { grupo: 'puente', atributos: ['id_periodo_entidad', 'clave_ent', 'id_anio'], pk: 'id_periodo_entidad', desc: 'Combina entidad y año (única por pareja). Es el «dónde y cuándo» común a delitos y víctimas.' },
  BIEN_JURIDICO_AFECTADO: { grupo: 'delito', atributos: ['id_bien_juridico', 'bien_juridico_afectado'], pk: 'id_bien_juridico', desc: 'Primer nivel de la clasificación: el bien que la ley protege (la vida, el patrimonio, la familia…).' },
  TIPO_DELITO: { grupo: 'delito', atributos: ['id_tipo_delito', 'tipo_delito', 'id_bien_juridico'], pk: 'id_tipo_delito', desc: 'Segundo nivel: tipo de delito (robo, homicidio, lesiones…). Depende de un bien jurídico.' },
  SUBTIPO_DELITO: { grupo: 'delito', atributos: ['id_subtipo_delito', 'subtipo_delito', 'id_tipo_delito'], pk: 'id_subtipo_delito', desc: 'Tercer nivel: subtipo (por ejemplo, homicidio doloso o robo a casa habitación).' },
  MODALIDAD: { grupo: 'delito', atributos: ['id_modalidad', 'modalidad', 'id_subtipo_delito'], pk: 'id_modalidad', desc: 'Cuarto nivel: cómo se cometió (con arma de fuego, con violencia…). Única por subtipo y nombre.' },
  CLASIFICACION_DELITO_ESTATAL: { grupo: 'puente', atributos: ['id_clasificacion_estatal', 'id_periodo_entidad', 'id_modalidad'], pk: 'id_clasificacion_estatal', desc: 'El enlace común entre los dos datasets: una modalidad de delito en una entidad y año. Delitos y víctimas cuelgan de ella.' },
  SEXO: { grupo: 'perfil', atributos: ['id_sexo', 'sexo'], pk: 'id_sexo', desc: 'Hombre, mujer o no identificado.' },
  RANGO_EDAD: { grupo: 'perfil', atributos: ['id_rango_edad', 'rango_edad'], pk: 'id_rango_edad', desc: 'Rangos de edad de la víctima definidos por el SESNSP.' },
  PERFIL_VICTIMA: { grupo: 'puente', atributos: ['id_perfil_victima', 'id_sexo', 'id_rango_edad'], pk: 'id_perfil_victima', desc: 'Combinación de sexo y rango de edad (18 perfiles). Evita repetir dos llaves en cada fila de víctimas.' },
  DELITOS_POR_MES: { grupo: 'hechos', atributos: ['id_delito_mes', 'id_clasificacion_estatal', 'id_mes', 'delitos_mes'], pk: 'id_delito_mes', desc: 'Tabla de hechos del dataset de delitos: cuántos delitos de una clasificación estatal hubo en un mes.' },
  VICTIMAS_POR_MES: { grupo: 'hechos', atributos: ['id_victima_mes', 'id_clasificacion_estatal', 'id_perfil_victima', 'id_mes', 'victimas_mes'], pk: 'id_victima_mes', desc: 'Tabla de hechos del dataset de víctimas: cuántas víctimas de un perfil hubo por clasificación y mes.' },
};

/** Relaciones del diagrama E-R: [entidad «1», verbo, entidad «N»]. */
export const RELACIONES = [
  ['BIEN_JURIDICO_AFECTADO', 'agrupa', 'TIPO_DELITO'],
  ['TIPO_DELITO', 'se divide en', 'SUBTIPO_DELITO'],
  ['SUBTIPO_DELITO', 'se comete con', 'MODALIDAD'],
  ['MODALIDAD', 'clasifica', 'CLASIFICACION_DELITO_ESTATAL'],
  ['PERIODO_ENTIDAD', 'registra', 'CLASIFICACION_DELITO_ESTATAL'],
  ['ANIO', 'abarca', 'PERIODO_ENTIDAD'],
  ['ENTIDAD', 'tiene', 'PERIODO_ENTIDAD'],
  ['CLASIFICACION_DELITO_ESTATAL', 'contabiliza', 'DELITOS_POR_MES'],
  ['CLASIFICACION_DELITO_ESTATAL', 'afecta a', 'VICTIMAS_POR_MES'],
  ['MES', 'ocurre en', 'DELITOS_POR_MES'],
  ['MES', 'se registra en', 'VICTIMAS_POR_MES'],
  ['TRIMESTRE', 'agrupa', 'MES'],
  ['PERFIL_VICTIMA', 'describe', 'VICTIMAS_POR_MES'],
  ['SEXO', 'define', 'PERFIL_VICTIMA'],
  ['RANGO_EDAD', 'define', 'PERFIL_VICTIMA'],
];
