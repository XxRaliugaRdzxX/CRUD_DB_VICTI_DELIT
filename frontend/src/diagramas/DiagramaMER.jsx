import { useMemo, useRef, useState } from 'react';
import { ENTIDADES, GRUPOS } from './modelo.js';
import { COLORES, textoSobre } from '../tema.js';
import { ControlesZoom, exportarSvgPng } from './svgUtil.jsx';

/** Posición (columna, y) de cada tabla: de izquierda a derecha, de catálogos a hechos. */
const LAYOUT = {
  TRIMESTRE: [0, 20], ENTIDAD: [0, 140], ANIO: [0, 260], BIEN_JURIDICO_AFECTADO: [0, 400], SEXO: [0, 600], RANGO_EDAD: [0, 720],
  MES: [1, 20], PERIODO_ENTIDAD: [1, 190], TIPO_DELITO: [1, 400], PERFIL_VICTIMA: [1, 640],
  SUBTIPO_DELITO: [2, 400],
  MODALIDAD: [3, 400],
  CLASIFICACION_DELITO_ESTATAL: [4, 250],
  DELITOS_POR_MES: [5, 60], VICTIMAS_POR_MES: [5, 420],
};
const ANCHO = 250;
const PASO = 300;
const CAB = 34;
const FILA = 25;
const W = 20 + 5 * PASO + ANCHO + 20;
const H = 840;

/**
 * Diagrama relacional (pata de gallo) generado a partir de los metadatos reales:
 * columnas y llaves foráneas leídas de information_schema.
 */
export default function DiagramaMER({ tablas, alSeleccionar }) {
  const [activa, setActiva] = useState(null);
  const [escala, setEscala] = useState(0.6);
  const svgRef = useRef(null);

  const { cajas, enlaces } = useMemo(() => {
    const cajas = {};
    tablas.forEach((t) => {
      const [col, y] = LAYOUT[t.tabla] ?? [0, 0];
      cajas[t.tabla] = { ...t, x: 20 + col * PASO, y, alto: CAB + t.columnas.length * FILA };
    });
    const filaY = (caja, columna) => caja.y + CAB + caja.columnas.findIndex((c) => c.columna === columna) * FILA + FILA / 2;
    const enlaces = [];
    tablas.forEach((t) => {
      t.restricciones.filter((r) => r.tipo === 'FOREIGN KEY').forEach((r) => {
        const hijo = cajas[t.tabla];
        const padre = cajas[r.tabla_ref];
        if (!hijo || !padre) return;
        const x1 = padre.x + ANCHO;
        const y1 = filaY(padre, r.columna_ref);
        const x2 = hijo.x;
        const y2 = filaY(hijo, r.columnas);
        const dx = Math.max(60, (x2 - x1) / 2);
        enlaces.push({
          id: `${t.tabla}.${r.nombre}`, padre: r.tabla_ref, hijo: t.tabla, nombre: r.nombre, x1, y1, x2, y2,
          d: `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2 - 16},${y2} L${x2},${y2}`,
          regla: `ON UPDATE ${r.al_actualizar} · ON DELETE ${r.al_eliminar}`,
        });
      });
    });
    return { cajas, enlaces };
  }, [tablas]);

  const relacionada = (tabla) => !activa || tabla === activa || enlaces.some((e) => (e.padre === activa && e.hijo === tabla) || (e.hijo === activa && e.padre === tabla));

  const exportar = () => exportarSvgPng(svgRef.current, W, H, 'modelo_relacional');

  return (
    <>
      <div className="leyenda-diagrama" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
          {Object.entries(GRUPOS).map(([k, g]) => (
            <span key={k}><i style={{ width: 14, height: 14, borderRadius: 4, background: g.color, display: 'inline-block' }} /> {g.nombre}</span>
          ))}
          <span><span className="etiqueta-llave etiqueta-llave--pk">PK</span>llave primaria</span>
          <span><span className="etiqueta-llave etiqueta-llave--fk">FK</span>llave foránea</span>
          <span><span className="etiqueta-llave etiqueta-llave--uq">UQ</span>única</span>
        </div>
        <ControlesZoom setEscala={setEscala} inicial={0.6} alExportar={exportar} />
      </div>
      <div className="diagrama" style={{ maxHeight: 720 }}>
        <svg
          ref={svgRef}
          xmlns="http://www.w3.org/2000/svg"
          viewBox={`0 0 ${W} ${H}`}
          width={W * escala}
          height={H * escala}
          role="img"
          aria-label="Modelo relacional con 15 tablas, sus columnas y llaves foráneas"
          style={{ fontFamily: 'Inter, system-ui, sans-serif' }}
        >
          {/* Relaciones (debajo de las tablas) */}
          {enlaces.map((e) => {
            const on = activa && (e.padre === activa || e.hijo === activa);
            const color = on ? COLORES.carmesi : '#B89A90';
            const op = !activa || on ? 1 : 0.15;
            return (
              <g key={e.id} opacity={op} style={{ transition: 'opacity .2s' }}>
                <title>{`${e.hijo} → ${e.padre} (${e.nombre}): ${e.regla}`}</title>
                <path d={e.d} fill="none" stroke={color} strokeWidth={on ? 2.6 : 1.6} />
                {/* Lado «uno» (padre): dos barras */}
                <path d={`M${e.x1 + 8},${e.y1 - 7} v14 M${e.x1 + 13},${e.y1 - 7} v14`} stroke={color} strokeWidth={on ? 2.4 : 1.6} />
                {/* Lado «muchos» (hijo): pata de gallo con barra de obligatoriedad */}
                <path d={`M${e.x2 - 14},${e.y2} L${e.x2},${e.y2 - 7} M${e.x2 - 14},${e.y2} L${e.x2},${e.y2 + 7} M${e.x2 - 18},${e.y2 - 7} v14`} stroke={color} strokeWidth={on ? 2.4 : 1.6} fill="none" />
              </g>
            );
          })}

          {/* Tablas */}
          {Object.values(cajas).map((c) => {
            const g = ENTIDADES[c.tabla]?.grupo ?? 'puente';
            const color = GRUPOS[g].color;
            const fks = new Set(c.restricciones.filter((r) => r.tipo === 'FOREIGN KEY').flatMap((r) => r.columnas.split(',')));
            const uqs = new Set(c.restricciones.filter((r) => r.tipo === 'UNIQUE').flatMap((r) => r.columnas.split(',')));
            return (
              <g
                key={c.tabla}
                transform={`translate(${c.x},${c.y})`}
                opacity={relacionada(c.tabla) ? 1 : 0.3}
                style={{ cursor: 'pointer', transition: 'opacity .2s' }}
                onMouseEnter={() => setActiva(c.tabla)}
                onMouseLeave={() => setActiva(null)}
                onFocus={() => setActiva(c.tabla)}
                onBlur={() => setActiva(null)}
                onClick={() => alSeleccionar?.(c.tabla)}
                onKeyDown={(ev) => (ev.key === 'Enter' || ev.key === ' ') && alSeleccionar?.(c.tabla)}
                tabIndex={0}
                role="button"
                aria-label={`Tabla ${c.tabla}, ${c.columnas.length} columnas, ${c.filas} filas`}
              >
                <rect width={ANCHO} height={c.alto} rx="10" fill="#fff" stroke={activa === c.tabla ? COLORES.carmesi : '#E2CFC7'} strokeWidth={activa === c.tabla ? 2.5 : 1.2}
                  style={{ filter: 'drop-shadow(0 4px 10px rgba(67,14,53,.12))' }} />
                <path d={`M0,10 a10,10 0 0 1 10,-10 h${ANCHO - 20} a10,10 0 0 1 10,10 v${CAB - 10} h-${ANCHO} z`} fill={color} />
                <text x="12" y="22" fill={textoSobre(color)} fontSize="12.5" fontWeight="700" fontFamily="Poppins, sans-serif">{c.tabla}</text>
                <text x={ANCHO - 10} y="22" fill={textoSobre(color)} fontSize="10.5" textAnchor="end" opacity=".85">{Number(c.filas).toLocaleString('es-MX')}</text>
                {c.columnas.map((col, i) => {
                  const y = CAB + i * FILA;
                  const pk = col.llave === 'PRI';
                  const fk = fks.has(col.columna);
                  return (
                    <g key={col.columna} transform={`translate(0,${y})`}>
                      {i > 0 && <line x1="8" x2={ANCHO - 8} y1="0" y2="0" stroke="#F3E8E3" />}
                      {pk && <rect x="8" y="6" width="22" height="13" rx="3" fill={COLORES.ocre} />}
                      {pk && <text x="19" y="16" fontSize="8.5" fontWeight="800" fill={COLORES.ciruela} textAnchor="middle">PK</text>}
                      {fk && <rect x={pk ? 33 : 8} y="6" width="22" height="13" rx="3" fill={COLORES.durazno} />}
                      {fk && <text x={(pk ? 33 : 8) + 11} y="16" fontSize="8.5" fontWeight="800" fill="#6b2219" textAnchor="middle">FK</text>}
                      {!pk && !fk && uqs.has(col.columna) && <rect x="8" y="6" width="22" height="13" rx="3" fill={COLORES.ciruela + '22'} />}
                      {!pk && !fk && uqs.has(col.columna) && <text x="19" y="16" fontSize="8.5" fontWeight="800" fill={COLORES.ciruela} textAnchor="middle">UQ</text>}
                      <text x="62" y="16.5" fontSize="11.5" fill={COLORES.texto} fontWeight={pk ? 700 : 400}>{col.columna}</text>
                      <text x={ANCHO - 10} y="16.5" fontSize="10.5" fill={COLORES.textoSuave} textAnchor="end">{col.tipo.replace(' unsigned', ' u')}</text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
      <p className="leyenda-nota">
        Generado en vivo desde <code>information_schema</code>: cada línea es una llave foránea real. Pasa el cursor sobre una tabla para
        resaltar sus relaciones y haz clic para ver su detalle.
      </p>
    </>
  );
}
