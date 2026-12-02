import { useMemo, useRef, useState } from 'react';
import { ENTIDADES, GRUPOS, RELACIONES } from './modelo.js';
import { COLORES, textoSobre } from '../tema.js';
import { ControlesZoom, exportarSvgPng } from './svgUtil.jsx';

/** Posición de cada entidad y ángulos (grados) hacia donde se dibujan sus atributos. */
const POS = {
  BIEN_JURIDICO_AFECTADO: [100, 80, [-155, -25]],
  TIPO_DELITO: [100, 330, [180, 0]],
  SUBTIPO_DELITO: [100, 580, [180, 125]],
  MODALIDAD: [420, 580, [-60, -120]],
  CLASIFICACION_DELITO_ESTATAL: [760, 580, [-28]],
  PERIODO_ENTIDAD: [760, 300, [180]],
  ANIO: [560, 80, [180, -100]],
  ENTIDAD: [960, 80, [0, -80]],
  DELITOS_POR_MES: [560, 880, [200, 160]],
  VICTIMAS_POR_MES: [1010, 880, [-40, 75]],
  MES: [790, 1130, [20, 90]],
  TRIMESTRE: [420, 1250, [180, 105]],
  PERFIL_VICTIMA: [1300, 880, [95]],
  SEXO: [1560, 760, [-60, 0]],
  RANGO_EDAD: [1560, 1020, [0, 60]],
};

/** En notación Chen las llaves foráneas no son atributos: se representan con la relación. */
const atributosPropios = (nombre) => {
  const e = ENTIDADES[nombre];
  return e.atributos.filter((a) => a === e.pk || !(a.startsWith('id_') || a === 'clave_ent'));
};

const anchoEntidad = (n) => n.length * 8.3 + 30;
const anchoAtributo = (a) => a.length * 7 + 26;
const anchoRombo = (v) => v.length * 7.2 + 56;

export default function DiagramaChen({ alSeleccionar }) {
  const [activa, setActiva] = useState(null);
  const [escala, setEscala] = useState(0.62);
  const svgRef = useRef(null);

  const { entidades, atributos, rombos, caja } = useMemo(() => {
    const entidades = Object.entries(POS).map(([nombre, [x, y]]) => ({ nombre, x, y, w: anchoEntidad(nombre), h: 44 }));
    const atributos = [];
    Object.entries(POS).forEach(([nombre, [x, y, angulos]]) => {
      atributosPropios(nombre).forEach((a, i) => {
        const ang = ((angulos[i] ?? angulos[0] + i * 40) * Math.PI) / 180;
        const dist = 78 + a.length * 3.4;
        atributos.push({ entidad: nombre, nombre: a, pk: a === ENTIDADES[nombre].pk, x: x + Math.cos(ang) * dist, y: y + Math.sin(ang) * dist, w: anchoAtributo(a), h: 32, ex: x, ey: y });
      });
    });
    const rombos = RELACIONES.map(([uno, verbo, muchos]) => {
      const [x1, y1] = POS[uno];
      const [x2, y2] = POS[muchos];
      return { uno, verbo, muchos, x: (x1 + x2) / 2, y: (y1 + y2) / 2, x1, y1, x2, y2, w: anchoRombo(verbo), h: 46 };
    });
    const todos = [...entidades, ...atributos, ...rombos];
    const minX = Math.min(...todos.map((n) => n.x - n.w / 2)) - 24;
    const minY = Math.min(...todos.map((n) => n.y - n.h / 2)) - 24;
    const maxX = Math.max(...todos.map((n) => n.x + n.w / 2)) + 24;
    const maxY = Math.max(...todos.map((n) => n.y + n.h / 2)) + 24;
    return { entidades, atributos, rombos, caja: { x: minX, y: minY, w: maxX - minX, h: maxY - minY } };
  }, []);

  const conectada = (nombre) => !activa || nombre === activa || rombos.some((r) => (r.uno === activa && r.muchos === nombre) || (r.muchos === activa && r.uno === nombre));
  const romboActivo = (r) => !activa || r.uno === activa || r.muchos === activa;
  const tenue = (on) => ({ opacity: on ? 1 : 0.14, transition: 'opacity .2s' });

  const etiquetaCard = (xa, ya, xb, yb, texto, on) => {
    const t = 0.5;
    const x = xa + (xb - xa) * t;
    const y = ya + (yb - ya) * t;
    return (
      <g style={tenue(on)}>
        <rect x={x - 9} y={y - 10} width="18" height="20" rx="5" fill="#fff" stroke={COLORES.durazno} />
        <text x={x} y={y + 5} textAnchor="middle" fontSize="13" fontWeight="800" fill={COLORES.carmesi}>{texto}</text>
      </g>
    );
  };

  return (
    <>
      <div className="leyenda-diagrama" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
          {Object.entries(GRUPOS).map(([k, g]) => (
            <span key={k}><i style={{ width: 14, height: 14, borderRadius: 4, background: g.color, display: 'inline-block' }} /> {g.nombre}</span>
          ))}
          <span><i style={{ width: 22, height: 12, borderRadius: '50%', background: '#FEF3D6', border: '2px solid #D9A93A', display: 'inline-block' }} /> Identificador</span>
          <span><i style={{ width: 14, height: 14, background: COLORES.ocre, transform: 'rotate(45deg)', display: 'inline-block' }} /> Relación</span>
        </div>
        <ControlesZoom setEscala={setEscala} inicial={0.62} alExportar={() => exportarSvgPng(svgRef.current, caja.w, caja.h, 'diagrama_entidad_relacion_chen')} />
      </div>
      <div className="diagrama" style={{ maxHeight: 760 }}>
        <svg
          ref={svgRef}
          xmlns="http://www.w3.org/2000/svg"
          viewBox={`${caja.x} ${caja.y} ${caja.w} ${caja.h}`}
          width={caja.w * escala}
          height={caja.h * escala}
          role="img"
          aria-label="Diagrama entidad-relación en notación Chen: 15 entidades, sus atributos y 15 relaciones uno a muchos"
          style={{ fontFamily: 'Inter, system-ui, sans-serif' }}
        >
          {/* Líneas atributo-entidad */}
          {atributos.map((a) => (
            <line key={`l-${a.entidad}-${a.nombre}`} x1={a.ex} y1={a.ey} x2={a.x} y2={a.y} stroke="#C9AFA6" strokeWidth="1.2" style={tenue(!activa || a.entidad === activa)} />
          ))}
          {/* Líneas entidad-relación-entidad */}
          {rombos.map((r) => {
            const on = romboActivo(r);
            const color = activa && on ? COLORES.carmesi : COLORES.ciruela;
            return (
              <g key={`r-${r.uno}-${r.muchos}`} style={tenue(on)}>
                <line x1={r.x1} y1={r.y1} x2={r.x} y2={r.y} stroke={color} strokeWidth={activa && on ? 2.6 : 1.8} />
                <line x1={r.x} y1={r.y} x2={r.x2} y2={r.y2} stroke={color} strokeWidth={activa && on ? 2.6 : 1.8} />
              </g>
            );
          })}
          {rombos.map((r) => (
            <g key={`c-${r.uno}-${r.muchos}`}>
              {etiquetaCard(r.x1, r.y1, r.x, r.y, '1', romboActivo(r))}
              {etiquetaCard(r.x, r.y, r.x2, r.y2, 'N', romboActivo(r))}
            </g>
          ))}
          {/* Atributos */}
          {atributos.map((a) => (
            <g key={`a-${a.entidad}-${a.nombre}`} style={tenue(!activa || a.entidad === activa)}>
              <title>{`${a.nombre}: ${a.pk ? 'atributo identificador (llave primaria)' : 'atributo'} de ${a.entidad}`}</title>
              <ellipse cx={a.x} cy={a.y} rx={a.w / 2} ry={a.h / 2} fill={a.pk ? '#FEF3D6' : '#fff'} stroke={a.pk ? '#D9A93A' : '#C9AFA6'} strokeWidth={a.pk ? 2 : 1.2} />
              <text x={a.x} y={a.y + 4} textAnchor="middle" fontSize="11.5" fontWeight={a.pk ? 700 : 400} fill={a.pk ? COLORES.ciruela : COLORES.texto} textDecoration={a.pk ? 'underline' : undefined}>{a.nombre}</text>
            </g>
          ))}
          {/* Relaciones */}
          {rombos.map((r) => (
            <g key={`d-${r.uno}-${r.muchos}`} style={tenue(romboActivo(r))}>
              <title>{`${r.uno} ${r.verbo} ${r.muchos} (1:N)`}</title>
              <polygon points={`${r.x},${r.y - r.h / 2} ${r.x + r.w / 2},${r.y} ${r.x},${r.y + r.h / 2} ${r.x - r.w / 2},${r.y}`} fill={COLORES.ocre} stroke="#B8902F" strokeWidth="1.5" />
              <text x={r.x} y={r.y + 4} textAnchor="middle" fontSize="11" fontWeight="600" fill={COLORES.ciruela}>{r.verbo}</text>
            </g>
          ))}
          {/* Entidades */}
          {entidades.map((e) => {
            const color = GRUPOS[ENTIDADES[e.nombre].grupo].color;
            return (
              <g
                key={e.nombre}
                style={{ ...tenue(conectada(e.nombre)), cursor: 'pointer' }}
                onMouseEnter={() => setActiva(e.nombre)}
                onMouseLeave={() => setActiva(null)}
                onFocus={() => setActiva(e.nombre)}
                onBlur={() => setActiva(null)}
                onClick={() => alSeleccionar?.(e.nombre)}
                onKeyDown={(ev) => (ev.key === 'Enter' || ev.key === ' ') && alSeleccionar?.(e.nombre)}
                tabIndex={0}
                role="button"
                aria-label={`Entidad ${e.nombre}`}
              >
                <title>{ENTIDADES[e.nombre].desc}</title>
                <rect x={e.x - e.w / 2} y={e.y - e.h / 2} width={e.w} height={e.h} rx="6" fill={color}
                  stroke={activa === e.nombre ? COLORES.ocre : '#2A0721'} strokeWidth={activa === e.nombre ? 3 : 1.5}
                  style={{ filter: 'drop-shadow(0 4px 8px rgba(67,14,53,.25))' }} />
                <text x={e.x} y={e.y + 4.5} textAnchor="middle" fontSize="12.5" fontWeight="700" fill={textoSobre(color)} fontFamily="Poppins, sans-serif">{e.nombre}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <p className="leyenda-nota">
        En notación Chen las llaves foráneas no se dibujan como atributos: se expresan con las relaciones (rombos) y su cardinalidad. Pasa
        el cursor sobre una entidad para resaltar sus relaciones y haz clic para ver su detalle.
      </p>
    </>
  );
}
