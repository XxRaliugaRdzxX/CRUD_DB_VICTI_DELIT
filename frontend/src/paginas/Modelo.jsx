import { useMemo, useState } from 'react';
import {
  Workflow, Boxes, Shapes, Network, Layers, BookMarked, Code2, FileDown, Database, KeyRound, Link2, Rows3, X,
} from 'lucide-react';
import { api } from '../api.js';
import { Tarjeta, ErrorCarga, EsqueletoGrafica, useDatos } from '../componentes/ui.jsx';
import DiagramaChen from '../diagramas/DiagramaChen.jsx';
import DiagramaMER from '../diagramas/DiagramaMER.jsx';
import { ENTIDADES, GRUPOS, RELACIONES } from '../diagramas/modelo.js';
import { fmt, textoSobre } from '../tema.js';

const PESTANAS = [
  ['proceso', 'Proceso de diseño', Workflow],
  ['entidades', 'Entidades y atributos', Boxes],
  ['chen', 'Diagrama E-R (Chen)', Shapes],
  ['mer', 'Modelo relacional', Network],
  ['normalizacion', 'Normalización', Layers],
  ['diccionario', 'Diccionario de datos', BookMarked],
  ['sql', 'SQL', Code2],
];

export default function Modelo() {
  const [pestana, setPestana] = useState('proceso');
  const [seleccion, setSeleccion] = useState(null);
  const { datos, error, recargar } = useDatos(() => api('/modelo'), []);

  return (
    <div className="pagina">
      <div className="encabezado">
        <div>
          <h2>Del dataset a la base de datos</h2>
          <p>
            Cómo pasamos de dos archivos planos del SESNSP a un modelo relacional normalizado de 15 tablas: identificación de entidades,
            atributos, relaciones, normalización, implementación en MySQL y carga de datos.
          </p>
        </div>
        <div className="encabezado__acciones">
          <a className="boton boton--secundario" href="/diagramas/MER_Delictos.pdf" download><FileDown size={16} aria-hidden="true" /> MER original (PDF)</a>
          <a className="boton boton--secundario" href="/diagramas/er_chen.png" download><FileDown size={16} aria-hidden="true" /> E-R original (PNG)</a>
        </div>
      </div>

      {datos && (
        <div className="rejilla rejilla--kpi" style={{ marginBottom: 20 }}>
          <Mini icono={Database} titulo="Tablas" valor={datos.tablas.length} nota="15 entidades del MER" />
          <Mini icono={Link2} titulo="Llaves foráneas" valor={datos.tablas.flatMap((t) => t.restricciones).filter((r) => r.tipo === 'FOREIGN KEY').length} nota="ON DELETE RESTRICT" />
          <Mini icono={KeyRound} titulo="Restricciones UNIQUE y CHECK" valor={datos.tablas.flatMap((t) => t.restricciones).filter((r) => r.tipo === 'UNIQUE' || r.tipo === 'CHECK').length} nota="Integridad de dominio" />
          <Mini icono={Rows3} titulo="Filas totales" valor={fmt(datos.total_filas)} nota="Conteo en vivo" />
          <Mini icono={Layers} titulo="Vistas" valor={datos.vistas.length} nota={datos.vistas.join(', ')} />
        </div>
      )}

      <div className="pestanas" role="tablist" aria-label="Secciones del modelo de datos">
        {PESTANAS.map(([id, t, Icono]) => (
          <button key={id} type="button" role="tab" id={`tab-${id}`} aria-controls={`panel-${id}`} aria-selected={pestana === id} onClick={() => setPestana(id)}>
            <Icono size={16} aria-hidden="true" /> {t}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${pestana}`} aria-labelledby={`tab-${pestana}`} key={pestana} style={{ animation: 'aparecer 300ms ease both' }}>
        {error && <Tarjeta><ErrorCarga error={error} reintentar={recargar} /></Tarjeta>}
        {pestana === 'proceso' && <Proceso irA={setPestana} />}
        {pestana === 'entidades' && (datos ? <Entidades tablas={datos.tablas} alSeleccionar={setSeleccion} /> : <EsqueletoGrafica alto={400} />)}
        {pestana === 'chen' && (
          <Tarjeta titulo="Diagrama entidad-relación (notación Chen)" subtitulo="Rectángulo = entidad · óvalo = atributo (subrayado = identificador) · rombo = relación · 1 / N = cardinalidad." icono={Shapes}>
            <DiagramaChen alSeleccionar={setSeleccion} />
          </Tarjeta>
        )}
        {pestana === 'mer' && (
          <Tarjeta titulo="Modelo relacional (notación pata de gallo)" subtitulo="Tablas, columnas, tipos y llaves tal como existen en MySQL." icono={Network}>
            {datos ? <DiagramaMER tablas={datos.tablas} alSeleccionar={setSeleccion} /> : <EsqueletoGrafica alto={500} />}
          </Tarjeta>
        )}
        {pestana === 'normalizacion' && <Normalizacion />}
        {pestana === 'diccionario' && (datos ? <Diccionario tablas={datos.tablas} /> : <EsqueletoGrafica alto={400} />)}
        {pestana === 'sql' && <Sql />}
      </div>

      {seleccion && datos && <DetalleTabla tabla={datos.tablas.find((t) => t.tabla === seleccion)} alCerrar={() => setSeleccion(null)} />}
    </div>
  );
}

function Mini({ icono: Icono, titulo, valor, nota }) {
  return (
    <div className="kpi">
      <div className="kpi__cabeza"><span className="kpi__icono" aria-hidden="true"><Icono size={18} /></span>{titulo}</div>
      <div className="kpi__valor">{valor}</div>
      <div className="kpi__nota">{nota}</div>
    </div>
  );
}

function Proceso({ irA }) {
  const pasos = [
    {
      t: 'Entender las fuentes',
      c: (
        <>
          <p>Partimos de dos datos abiertos del SESNSP con la metodología RNID 2026:</p>
          <ul>
            <li><strong>RNID Delitos Estatal 2026</strong> (CSV): año, entidad, bien jurídico, tipo, subtipo, modalidad y 12 columnas de meses.</li>
            <li><strong>RNID Víctimas Estatal 2026</strong> (XLSX/CSV): las mismas columnas más sexo y rango de edad, y otras 12 columnas de meses.</li>
          </ul>
          <p style={{ marginTop: 8 }}>Ambos están en formato ancho: una fila con un mes por columna, y los nombres de los catálogos se repiten en cada fila.</p>
        </>
      ),
    },
    {
      t: 'Identificar entidades',
      c: (
        <>
          <p>Separamos cada concepto que se repetía en su propia entidad y los agrupamos en cuatro familias:</p>
          <ul>
            <li><strong>Tiempo y lugar:</strong> ENTIDAD, ANIO, TRIMESTRE y MES.</li>
            <li><strong>Clasificación del delito</strong> (jerarquía de 4 niveles): BIEN_JURIDICO_AFECTADO › TIPO_DELITO › SUBTIPO_DELITO › MODALIDAD.</li>
            <li><strong>Perfil de la víctima:</strong> SEXO y RANGO_EDAD.</li>
            <li><strong>Hechos:</strong> DELITOS_POR_MES y VICTIMAS_POR_MES, que guardan las cantidades.</li>
          </ul>
        </>
      ),
      ir: 'entidades',
    },
    {
      t: 'Definir atributos y llaves',
      c: (
        <p>
          Cada entidad tiene una llave primaria sustituta (<code>AUTO_INCREMENT</code>), salvo ENTIDAD, que usa la clave oficial del INEGI. Los
          nombres descriptivos llevan <code>UNIQUE</code> para impedir duplicados, y las cantidades llevan <code>CHECK (&gt;= 0)</code>.
        </p>
      ),
      ir: 'diccionario',
    },
    {
      t: 'Relaciones y cardinalidad',
      c: (
        <p>
          Todas las relaciones son 1:N. Las relaciones N:M se resolvieron con <strong>tablas puente</strong>: PERIODO_ENTIDAD (entidad × año),
          CLASIFICACION_DELITO_ESTATAL (periodo × modalidad, el enlace común entre ambos datasets) y PERFIL_VICTIMA (sexo × rango de edad).
        </p>
      ),
      ir: 'chen',
    },
    {
      t: 'Normalizar hasta 3FN',
      c: <p>Pasamos los meses de columnas a filas (1FN), quitamos las dependencias parciales (2FN) y las transitivas, como tipo → bien jurídico (3FN).</p>,
      ir: 'normalizacion',
    },
    {
      t: 'Implementación física en MySQL 8',
      c: (
        <ul>
          <li>Motor InnoDB y utf8mb4, con llaves foráneas <code>ON UPDATE CASCADE ON DELETE RESTRICT</code>.</li>
          <li>Dos vistas consolidadas (<code>v_delitos_consolidado</code>, <code>v_victimas_consolidado</code>) para consultar sin repetir JOIN.</li>
          <li>Usuario de aplicación con privilegios mínimos: solo <code>SELECT, INSERT, UPDATE, DELETE</code>, sin DDL.</li>
          <li>Transacciones al crear registros: el periodo y la clasificación se resuelven o crean junto con el hecho, todo o nada.</li>
        </ul>
      ),
      ir: 'mer',
    },
    {
      t: 'Carga y validación',
      c: (
        <p>
          Transformamos los archivos de formato ancho a largo e insertamos 36,480 filas de delitos y 656,640 de víctimas. Antes de cargar el
          complemento de víctimas validamos que las 326,640 filas existentes coincidieran una por una con el archivo oficial (0 diferencias).
        </p>
      ),
    },
    {
      t: 'Explotación',
      c: <p>Sobre el modelo construimos este software: un CRUD con validación en cliente y servidor, un tablero de estadísticas con consultas agregadas y la historia de Querétaro.</p>,
    },
  ];
  return (
    <Tarjeta titulo="Proceso de diseño de la base de datos" subtitulo="Ocho pasos, del archivo plano a la herramienta" icono={Workflow}>
      <div className="pasos">
        {pasos.map((p, i) => (
          <div key={p.t} className="paso">
            <span className="paso__num" aria-hidden="true">{i + 1}</span>
            <div>
              <h3>{p.t}</h3>
              {p.c}
              {p.ir && (
                <button type="button" className="boton boton--fantasma boton--chico" style={{ marginTop: 8, paddingLeft: 0 }} onClick={() => irA(p.ir)}>
                  Ver {PESTANAS.find(([id]) => id === p.ir)[1].toLowerCase()} →
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </Tarjeta>
  );
}

function Entidades({ tablas, alSeleccionar }) {
  return (
    <div style={{ display: 'grid', gap: 20 }}>
      {Object.entries(GRUPOS).map(([k, g]) => (
        <Tarjeta key={k} titulo={g.nombre} subtitulo={`${tablas.filter((t) => ENTIDADES[t.tabla]?.grupo === k).length} tablas`} icono={Boxes}>
          <div className="entidades-rejilla">
            {tablas.filter((t) => ENTIDADES[t.tabla]?.grupo === k).map((t) => {
              const fks = new Set(t.restricciones.filter((r) => r.tipo === 'FOREIGN KEY').flatMap((r) => r.columnas.split(',')));
              return (
                <button key={t.tabla} type="button" className="entidad-ficha" onClick={() => alSeleccionar(t.tabla)} style={{ padding: 0, textAlign: 'left', font: 'inherit', cursor: 'pointer' }}
                  aria-label={`Ver detalle de ${t.tabla}`}>
                  <header style={{ background: g.color, color: textoSobre(g.color) }}>
                    {t.tabla} <small>{fmt(t.filas)} filas</small>
                  </header>
                  <ul>
                    {t.columnas.map((c) => (
                      <li key={c.columna}>
                        <code>
                          {c.llave === 'PRI' && <span className="etiqueta-llave etiqueta-llave--pk">PK</span>}
                          {fks.has(c.columna) && <span className="etiqueta-llave etiqueta-llave--fk">FK</span>}
                          {c.llave === 'UNI' && <span className="etiqueta-llave etiqueta-llave--uq">UQ</span>}
                          {c.columna}
                        </code>
                        <span>{c.tipo}</span>
                      </li>
                    ))}
                  </ul>
                  <p style={{ padding: '0 14px 12px', fontSize: 12.5, color: 'var(--texto-suave)' }}>{ENTIDADES[t.tabla]?.desc}</p>
                </button>
              );
            })}
          </div>
        </Tarjeta>
      ))}
    </div>
  );
}

function DetalleTabla({ tabla, alCerrar }) {
  if (!tabla) return null;
  const info = ENTIDADES[tabla.tabla];
  const rels = RELACIONES.filter(([a, , b]) => a === tabla.tabla || b === tabla.tabla);
  const g = GRUPOS[info?.grupo ?? 'puente'];
  return (
    <aside
      aria-label={`Detalle de ${tabla.tabla}`}
      style={{ position: 'fixed', right: 20, bottom: 20, width: 'min(420px, calc(100vw - 32px))', maxHeight: '70vh', overflowY: 'auto', zIndex: 60, background: '#fff', borderRadius: 18, boxShadow: 'var(--sombra-l)', border: '1px solid var(--borde)', animation: 'emerger 220ms ease' }}
    >
      <header style={{ background: g.color, color: textoSobre(g.color), padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderRadius: '18px 18px 0 0', position: 'sticky', top: 0 }}>
        <div>
          <small style={{ opacity: 0.85 }}>{g.nombre}</small>
          <h3 style={{ color: 'inherit', fontSize: 16 }}>{tabla.tabla}</h3>
        </div>
        <button type="button" className="boton-icono" style={{ color: 'inherit' }} onClick={alCerrar} aria-label="Cerrar detalle"><X size={18} /></button>
      </header>
      <div style={{ padding: 16, display: 'grid', gap: 12, fontSize: 13.5 }}>
        <p>{info?.desc}</p>
        <p><strong>{fmt(tabla.filas)}</strong> filas · {tabla.columnas.length} columnas</p>
        <div>
          <strong style={{ color: 'var(--ciruela)' }}>Restricciones</strong>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
            {tabla.restricciones.map((r) => (
              <li key={r.nombre}>
                <code>{r.nombre}</code> · {r.tipo}{' '}
                {r.tipo === 'FOREIGN KEY' ? `(${r.columnas}) → ${r.tabla_ref}` : r.tipo === 'CHECK' ? r.regla : `(${r.columnas})`}
              </li>
            ))}
          </ul>
        </div>
        {rels.length > 0 && (
          <div>
            <strong style={{ color: 'var(--ciruela)' }}>Relaciones</strong>
            <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
              {rels.map(([a, v, b]) => <li key={a + v + b}>{a} <em>{v}</em> {b} (1:N)</li>)}
            </ul>
          </div>
        )}
      </div>
    </aside>
  );
}

function Normalizacion() {
  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <Tarjeta titulo="Punto de partida: el archivo original" subtitulo="Una fila por clasificación, con los meses como columnas (formato ancho)" icono={Rows3}>
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>{['Año', 'Clave_Ent', 'Entidad', 'Bien jurídico', 'Tipo', 'Subtipo', 'Modalidad', 'Enero', 'Febrero', '…', 'Diciembre'].map((c) => <th key={c} scope="col"><span>{c}</span></th>)}</tr>
            </thead>
            <tbody>
              <tr><td>2026</td><td>22</td><td>Querétaro</td><td>El patrimonio</td><td>Robo</td><td>Robo a casa habitación</td><td>Con violencia</td><td className="num">…</td><td className="num">…</td><td>…</td><td className="num">…</td></tr>
              <tr><td>2026</td><td>22</td><td>Querétaro</td><td>El patrimonio</td><td>Robo</td><td>Robo a casa habitación</td><td>Sin violencia</td><td className="num">…</td><td className="num">…</td><td>…</td><td className="num">…</td></tr>
            </tbody>
          </table>
        </div>
        <p className="leyenda-nota">Problemas: grupo repetitivo de 12 meses, nombres repetidos en miles de filas y jerarquías mezcladas en la misma tabla.</p>
      </Tarjeta>
      <div className="normal-tabla">
        <div className="forma-normal">
          <h4><b>1FN</b> Valores atómicos, sin grupos repetidos</h4>
          <p>Los 12 meses dejan de ser columnas y se vuelven filas: cada fila de hechos guarda un solo mes y una sola cantidad.</p>
          <ul>
            <li>Antes: 1 fila × 12 columnas de meses.</li>
            <li>Después: 10 filas (enero a octubre) en DELITOS_POR_MES.</li>
          </ul>
        </div>
        <div className="forma-normal">
          <h4><b>2FN</b> Sin dependencias parciales</h4>
          <p>Los atributos que dependían solo de una parte de la llave compuesta pasan a su propia tabla:</p>
          <ul>
            <li>El nombre de la entidad depende solo de <code>clave_ent</code> → ENTIDAD.</li>
            <li>El trimestre depende solo del mes → MES.id_trimestre.</li>
            <li>Sexo y edad forman PERFIL_VICTIMA.</li>
          </ul>
        </div>
        <div className="forma-normal">
          <h4><b>3FN</b> Sin dependencias transitivas</h4>
          <p>La jerarquía del delito se separa nivel por nivel para que cada atributo dependa solo de su llave:</p>
          <ul>
            <li>modalidad → subtipo → tipo → bien jurídico.</li>
            <li>Cada nivel se guarda una sola vez y los hechos solo referencian la modalidad, a través de la clasificación estatal.</li>
          </ul>
        </div>
      </div>
      <Tarjeta titulo="Resultado" icono={Layers}>
        <p>
          El modelo final tiene <strong>10 catálogos</strong>, <strong>3 tablas puente</strong> (PERIODO_ENTIDAD, CLASIFICACION_DELITO_ESTATAL y PERFIL_VICTIMA) y <strong>2 tablas de hechos</strong>.
          Delitos y víctimas comparten la misma CLASIFICACION_DELITO_ESTATAL, así que ambos datasets se pueden cruzar por entidad, año y
          modalidad sin duplicar información.
        </p>
      </Tarjeta>
    </div>
  );
}

function Diccionario({ tablas }) {
  const [filtro, setFiltro] = useState('');
  const visibles = useMemo(() => tablas.filter((t) => !filtro || t.tabla === filtro), [tablas, filtro]);
  return (
    <Tarjeta
      titulo="Diccionario de datos"
      subtitulo="Leído en vivo de information_schema.COLUMNS"
      icono={BookMarked}
      acciones={
        <>
          <label htmlFor="dic-tabla" className="solo-lectores">Filtrar tabla</label>
          <select id="dic-tabla" value={filtro} onChange={(e) => setFiltro(e.target.value)} style={{ width: 'auto', minHeight: 36 }}>
            <option value="">Todas las tablas</option>
            {tablas.map((t) => <option key={t.tabla} value={t.tabla}>{t.tabla}</option>)}
          </select>
        </>
      }
    >
      <div className="tabla-contenedor" style={{ maxHeight: 640 }}>
        <table className="tabla">
          <thead>
            <tr>{['Tabla', 'Columna', 'Tipo', 'Nulo', 'Llave', 'Extra', 'Descripción'].map((c) => <th key={c} scope="col"><span>{c}</span></th>)}</tr>
          </thead>
          <tbody>
            {visibles.flatMap((t) =>
              t.columnas.map((c, i) => (
                <tr key={t.tabla + c.columna}>
                  <td>{i === 0 ? <strong>{t.tabla}</strong> : ''}</td>
                  <td><code>{c.columna}</code></td>
                  <td><code>{c.tipo}</code></td>
                  <td>{c.nulo === 'NO' ? 'NOT NULL' : 'NULL'}</td>
                  <td>{c.llave === 'PRI' ? <span className="etiqueta-llave etiqueta-llave--pk">PK</span> : c.llave === 'UNI' ? <span className="etiqueta-llave etiqueta-llave--uq">UQ</span> : c.llave === 'MUL' ? <span className="etiqueta-llave etiqueta-llave--fk">FK / índice</span> : ''}</td>
                  <td>{c.extra}{c.defecto !== null && c.defecto !== undefined ? ` DEFAULT ${c.defecto}` : ''}</td>
                  <td style={{ color: 'var(--texto-suave)' }}>{c.comentario || descripcionColumna(c.columna)}</td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      </div>
    </Tarjeta>
  );
}

function descripcionColumna(col) {
  if (col.startsWith('id_')) return `Identificador de ${col.slice(3).replace(/_/g, ' ')}`;
  const d = { delitos_mes: 'Número de delitos registrados en el mes', victimas_mes: 'Número de víctimas registradas en el mes', anio: 'Año calendario', mes: 'Nombre del mes', entidad: 'Nombre oficial de la entidad', sexo: 'Sexo de la víctima', rango_edad: 'Rango de edad de la víctima' };
  return d[col] ?? `Nombre del ${col.replace(/_/g, ' ')}`;
}

const SQL_DDL = `-- Tabla de hechos: delitos por clasificación estatal y mes
CREATE TABLE DELITOS_POR_MES (
  id_delito_mes            INT NOT NULL AUTO_INCREMENT,
  id_clasificacion_estatal INT NOT NULL,
  id_mes                   INT NOT NULL,
  delitos_mes              INT NOT NULL DEFAULT 0,
  CONSTRAINT pk_delitos_por_mes PRIMARY KEY (id_delito_mes),
  CONSTRAINT uq_delitos_por_mes UNIQUE (id_clasificacion_estatal, id_mes),
  CONSTRAINT ck_delitos_mes CHECK (delitos_mes >= 0),
  CONSTRAINT fk_delitos_clasificacion FOREIGN KEY (id_clasificacion_estatal)
    REFERENCES CLASIFICACION_DELITO_ESTATAL (id_clasificacion_estatal)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_delitos_mes FOREIGN KEY (id_mes)
    REFERENCES MES (id_mes) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;`;

const SQL_TX = `-- Alta de un registro desde el CRUD (consultas parametrizadas)
START TRANSACTION;
  -- 1. Resolver o crear el periodo (entidad + año)
  SELECT id_periodo_entidad FROM PERIODO_ENTIDAD
   WHERE clave_ent = ? AND id_anio = ? FOR UPDATE;
  INSERT INTO PERIODO_ENTIDAD (clave_ent, id_anio) VALUES (?, ?);  -- solo si no existe
  -- 2. Resolver o crear la clasificación estatal (periodo + modalidad)
  SELECT id_clasificacion_estatal FROM CLASIFICACION_DELITO_ESTATAL
   WHERE id_periodo_entidad = ? AND id_modalidad = ? FOR UPDATE;
  -- 3. Verificar que la combinación no exista e insertar el hecho
  INSERT INTO DELITOS_POR_MES (id_clasificacion_estatal, id_mes, delitos_mes)
  VALUES (?, ?, ?);
COMMIT;  -- ante cualquier error: ROLLBACK`;

const SQL_AGG = `-- Ranking de entidades (tablero de estadísticas)
SELECT p.clave_ent, SUM(f.delitos_mes) AS total
FROM DELITOS_POR_MES f
JOIN CLASIFICACION_DELITO_ESTATAL c ON c.id_clasificacion_estatal = f.id_clasificacion_estatal
JOIN PERIODO_ENTIDAD p             ON p.id_periodo_entidad = c.id_periodo_entidad
WHERE p.id_anio = ?
GROUP BY p.clave_ent;

-- Vista consolidada (extracto)
CREATE OR REPLACE VIEW v_delitos_consolidado AS
SELECT d.id_delito_mes, d.delitos_mes, e.entidad, a.anio, m.mes,
       bj.bien_juridico_afectado, td.tipo_delito, sd.subtipo_delito, mo.modalidad
FROM DELITOS_POR_MES d
JOIN CLASIFICACION_DELITO_ESTATAL c USING (id_clasificacion_estatal)
JOIN PERIODO_ENTIDAD pe ...;

-- Usuario de la aplicación con privilegios mínimos
GRANT SELECT, INSERT, UPDATE, DELETE, SHOW VIEW
  ON victimas_delitos_mexico_2026.* TO 'app_delitos'@'%';`;

function Sql() {
  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <Tarjeta titulo="Definición de una tabla de hechos (DDL)" subtitulo="Llaves, unicidad, dominio e integridad referencial" icono={Code2}>
        <Codigo texto={SQL_DDL} />
      </Tarjeta>
      <div className="rejilla rejilla--2">
        <Tarjeta titulo="Transacción de alta" subtitulo="Todo o nada: el hecho y sus puentes" icono={Code2}><Codigo texto={SQL_TX} /></Tarjeta>
        <Tarjeta titulo="Consultas agregadas, vistas y permisos" icono={Code2}><Codigo texto={SQL_AGG} /></Tarjeta>
      </div>
    </div>
  );
}

const PALABRAS = /\b(CREATE|TABLE|VIEW|OR|REPLACE|AS|SELECT|FROM|JOIN|ON|WHERE|AND|GROUP|BY|INSERT|INTO|VALUES|START|TRANSACTION|COMMIT|ROLLBACK|FOR|UPDATE|DELETE|CONSTRAINT|PRIMARY|KEY|FOREIGN|REFERENCES|UNIQUE|CHECK|NOT|NULL|DEFAULT|CASCADE|RESTRICT|ENGINE|GRANT|TO|USING|SUM|SHOW)\b/;
const TIPOS = /\b(INT|TINYINT|SMALLINT|VARCHAR|AUTO_INCREMENT|UNSIGNED|InnoDB)\b/;

function Codigo({ texto }) {
  return (
    <pre className="codigo">
      <code>
        {texto.split('\n').map((linea, i) => {
          const [codigo, ...com] = linea.split('--');
          return (
            <span key={i}>
              {codigo.split(/(\s+|[(),;])/).map((tok, j) => {
                if (PALABRAS.test(tok) && tok.match(PALABRAS)[0] === tok) return <span key={j} className="kw">{tok}</span>;
                if (TIPOS.test(tok) && tok.match(TIPOS)[0] === tok) return <span key={j} className="ty">{tok}</span>;
                return tok;
              })}
              {com.length > 0 && <span className="cm">--{com.join('--')}</span>}
              {'\n'}
            </span>
          );
        })}
      </code>
    </pre>
  );
}
