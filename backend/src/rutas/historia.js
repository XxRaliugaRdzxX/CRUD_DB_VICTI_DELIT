/**
 * Datos para el storytelling: Querétaro frente al país.
 * Todas las cifras salen de consultas agregadas sobre la base; el texto
 * narrativo se arma en el frontend con estos números.
 */
import { Router } from 'express';
import { asincrono } from '../errores.js';
import { filtroEntero } from '../validacion.js';
import { sumar, catalogos, nombre } from '../agregados.js';
import { tasa, POBLACION_2020, POBLACION_NACIONAL } from '../poblacion.js';
import { recordar } from '../cache.js';
import { tablero } from './estadisticas.js';

const VECINOS = [11, 13, 15, 16, 24]; // Guanajuato, Hidalgo, México, Michoacán, San Luis Potosí

const r = Router();

async function historia(clave) {
  const cat = await catalogos();
  const buscarTipo = (texto) => [...cat.tipos.values()].find((t) => t.nombre.toLowerCase() === texto)?.id;
  const idHomicidio = buscarTipo('homicidio');
  const idFeminicidio = buscarTipo('feminicidio');
  const f = { entidad: clave };

  const [nacional, local, dBienNac, vTipoSexo, vHomMes, vHomEnt, vSexoNac] = await Promise.all([
    tablero({ anio: null, entidad: null, tipo: null, sexo: null }),
    tablero({ anio: null, entidad: clave, tipo: null, sexo: null }),
    sumar('delitos', ['bien'], {}),
    sumar('victimas', ['tipo', 'sexo'], f),
    idHomicidio ? sumar('victimas', ['mes'], { ...f, tipo: idHomicidio }) : [],
    idHomicidio ? sumar('victimas', ['entidad'], { tipo: idHomicidio }) : [],
    sumar('victimas', ['sexo'], {}),
  ]);

  const ent = nacional.entidades;
  const yo = ent.find((e) => e.clave_ent === clave);
  const porTasa = [...ent].sort((a, b) => b.tasa_delitos - a.tasa_delitos);
  const dias = local.tendencia.length ? Math.round((Date.UTC(2026, local.tendencia.at(-1).id_mes, 0) - Date.UTC(2026, 0, 0)) / 86400000) : 0;

  // ¿En qué se concentra la entidad comparado con el país?
  const totalNac = nacional.kpis.total_delitos;
  const nacPorBien = new Map(dBienNac.map((b) => [b.bien, b.total]));
  const bienes = local.jerarquia.map((b) => ({
    bien: b.name,
    delitos: b.value,
    pct_local: (b.value / local.kpis.total_delitos) * 100,
    pct_nacional: ((nacPorBien.get(b.id) ?? 0) / totalNac) * 100,
  }));

  // Evolución mensual: índice base enero = 100 para comparar escalas distintas
  const base = (serie, campo) => serie[0]?.[campo] || 1;
  const evolucion = local.tendencia.map((m, i) => ({
    mes: m.mes,
    delitos: m.delitos,
    victimas: m.victimas,
    indice_local: Math.round((m.delitos / base(local.tendencia, 'delitos')) * 1000) / 10,
    indice_nacional: Math.round((nacional.tendencia[i].delitos / base(nacional.tendencia, 'delitos')) * 1000) / 10,
  }));

  // Víctimas por sexo en los delitos con más víctimas de la entidad
  const porTipo = new Map();
  for (const x of vTipoSexo) {
    if (!porTipo.has(x.tipo)) porTipo.set(x.tipo, { tipo: nombre(cat.tipos, x.tipo), total: 0, Hombre: 0, Mujer: 0, 'No identificado': 0 });
    const t = porTipo.get(x.tipo);
    t[nombre(cat.sexos, x.sexo)] = x.total;
    t.total += x.total;
  }
  const victimasPorTipo = [...porTipo.values()].filter((t) => t.total > 0).sort((a, b) => b.total - a.total);
  const totalV = local.kpis.total_victimas;
  const sexoLocal = (s) => local.perfil.filter((p) => p.sexo === s).reduce((a, p) => a + p.victimas, 0);
  const totalVNac = nacional.kpis.total_victimas;
  const mujeresNac = vSexoNac.find((x) => nombre(cat.sexos, x.sexo) === 'Mujer')?.total ?? 0;

  const homicidios = vHomEnt.find((x) => x.entidad === clave)?.total ?? 0;
  const homicidiosNac = vHomEnt.reduce((a, x) => a + x.total, 0);
  const feminicidio = victimasPorTipo.find((t) => porTipo.get(idFeminicidio) === t);

  const comparables = [clave, ...VECINOS.filter((v) => v !== clave)].map((k) => {
    const e = ent.find((x) => x.clave_ent === k);
    const h = vHomEnt.find((x) => x.entidad === k)?.total ?? 0;
    return { clave_ent: k, entidad: e?.entidad, tasa_delitos: e?.tasa_delitos, tasa_victimas: e?.tasa_victimas, tasa_homicidio: tasa(h, k), es_foco: k === clave };
  });

  return {
    entidad: { clave_ent: clave, nombre: nombre(cat.entidades, clave), poblacion: POBLACION_2020[clave] },
    nacional: { poblacion: POBLACION_NACIONAL, delitos: totalNac, victimas: totalVNac, tasa_delitos: tasa(totalNac), tasa_victimas: tasa(totalVNac), tasa_homicidio: tasa(homicidiosNac), pct_mujeres: totalVNac ? (mujeresNac / totalVNac) * 100 : 0 },
    periodo: { primer_mes: local.tendencia[0]?.mes, ultimo_mes: local.tendencia.at(-1)?.mes, meses: local.tendencia.length, dias },
    resumen: {
      delitos: local.kpis.total_delitos,
      victimas: totalV,
      delitos_por_dia: dias ? Math.round((local.kpis.total_delitos / dias) * 10) / 10 : null,
      victimas_por_dia: dias ? Math.round((totalV / dias) * 10) / 10 : null,
      pct_del_pais: (local.kpis.total_delitos / totalNac) * 100,
      lugar_absoluto: ent.findIndex((e) => e.clave_ent === clave) + 1,
      lugar_tasa: porTasa.findIndex((e) => e.clave_ent === clave) + 1,
      tasa_delitos: yo?.tasa_delitos,
      tasa_victimas: yo?.tasa_victimas,
      pct_poblacion: (POBLACION_2020[clave] / POBLACION_NACIONAL) * 100,
    },
    mapa: ent.map(({ clave_ent, entidad, delitos, victimas, tasa_delitos, tasa_victimas }) => ({ clave_ent, entidad, delitos, victimas, tasa_delitos, tasa_victimas })),
    bienes,
    tipos: local.tipos.slice(0, 10),
    jerarquia: local.jerarquia,
    evolucion,
    victimas: {
      perfil: local.perfil,
      por_tipo: victimasPorTipo.slice(0, 8),
      pct_mujeres: totalV ? (sexoLocal('Mujer') / totalV) * 100 : 0,
      pct_hombres: totalV ? (sexoLocal('Hombre') / totalV) * 100 : 0,
      menores: local.perfil.filter((p) => ['0 a 12 años', '13 a 17 años'].includes(p.rango_edad)).reduce((a, p) => a + p.victimas, 0),
    },
    vida: {
      homicidios,
      tasa_homicidio: tasa(homicidios, clave),
      feminicidios: feminicidio?.total ?? 0,
      por_mes: vHomMes.sort((a, b) => a.mes - b.mes).map((x) => ({ mes: nombre(cat.meses, x.mes), victimas: x.total })),
    },
    comparables,
  };
}

r.get(
  '/',
  asincrono(async (req, res) => {
    const clave = filtroEntero(req.query.entidad) ?? 22;
    res.json(await recordar(`historia:${clave}`, () => historia(clave)));
  }),
);

export default r;
