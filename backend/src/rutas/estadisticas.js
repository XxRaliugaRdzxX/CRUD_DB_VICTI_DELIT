import { Router } from 'express';
import { asincrono } from '../errores.js';
import { filtroEntero } from '../validacion.js';
import { sumar, catalogos, nombre } from '../agregados.js';
import { tasa } from '../poblacion.js';
import { recordar } from '../cache.js';

const r = Router();

const leerFiltros = (q) => ({
  anio: filtroEntero(q.anio),
  entidad: filtroEntero(q.entidad),
  tipo: filtroEntero(q.tipo),
  sexo: filtroEntero(q.sexo),
});

const sinEntidad = (f) => ({ ...f, entidad: null });

/** Arma el tablero completo de estadísticas con los filtros globales. */
export async function tablero(filtros) {
  const cat = await catalogos();
  const [
    dMes, vMes, dEnt, vEnt, dSub, vTipo, vPerfil, dTri, vTri, dEntMes, dTotal, vTotal,
  ] = await Promise.all([
    sumar('delitos', ['mes'], filtros),
    sumar('victimas', ['mes'], filtros),
    sumar('delitos', ['entidad'], sinEntidad(filtros)),
    sumar('victimas', ['entidad'], sinEntidad(filtros)),
    sumar('delitos', ['subtipo'], filtros),
    sumar('victimas', ['tipo'], filtros),
    sumar('victimas', ['sexo', 'edad'], filtros),
    sumar('delitos', ['trimestre'], filtros),
    sumar('victimas', ['trimestre'], filtros),
    sumar('delitos', ['entidad', 'mes'], sinEntidad(filtros)),
    sumar('delitos', [], filtros),
    sumar('victimas', [], filtros),
  ]);

  // Meses con registro (el corte llega a octubre; noviembre y diciembre no tienen filas)
  const mesesConDatos = [...new Set([...dMes, ...vMes].map((x) => x.mes))].sort((a, b) => a - b);
  const porMes = (lista) => new Map(lista.map((x) => [x.mes, x.total]));
  const dm = porMes(dMes);
  const vm = porMes(vMes);
  const tendencia = mesesConDatos.map((id) => ({
    id_mes: id, mes: nombre(cat.meses, id), delitos: dm.get(id) ?? 0, victimas: vm.get(id) ?? 0,
  }));

  // Ranking de entidades (siempre nacional, para comparar la entidad elegida)
  const ve = new Map(vEnt.map((x) => [x.entidad, x.total]));
  const entidades = dEnt
    .map((x) => ({
      clave_ent: x.entidad,
      entidad: nombre(cat.entidades, x.entidad),
      delitos: x.total,
      victimas: ve.get(x.entidad) ?? 0,
      tasa_delitos: tasa(x.total, x.entidad),
      tasa_victimas: tasa(ve.get(x.entidad) ?? 0, x.entidad),
    }))
    .sort((a, b) => b.delitos - a.delitos);

  // Jerarquía bien jurídico > tipo > subtipo para el treemap
  const arbol = new Map();
  for (const s of dSub) {
    if (!s.total) continue;
    const sub = cat.subtipos.get(s.subtipo);
    const tipo = cat.tipos.get(sub?.padre);
    const bien = cat.bienes.get(tipo?.padre);
    if (!bien) continue;
    if (!arbol.has(bien.id)) arbol.set(bien.id, { id: bien.id, name: bien.nombre, value: 0, children: new Map() });
    const b = arbol.get(bien.id);
    b.value += s.total;
    if (!b.children.has(tipo.id)) b.children.set(tipo.id, { id: tipo.id, name: tipo.nombre, value: 0, children: [] });
    const t = b.children.get(tipo.id);
    t.value += s.total;
    t.children.push({ id: sub.id, name: sub.nombre, value: s.total });
  }
  const jerarquia = [...arbol.values()]
    .map((b) => ({ ...b, children: [...b.children.values()].sort((x, y) => y.value - x.value) }))
    .sort((a, b) => b.value - a.value);

  const tiposDelitos = jerarquia
    .flatMap((b) => b.children.map((t) => ({ id: t.id, tipo: t.name, bien: b.name, delitos: t.value })))
    .sort((a, b) => b.delitos - a.delitos);
  const vt = new Map(vTipo.map((x) => [x.tipo, x.total]));
  tiposDelitos.forEach((t) => {
    t.victimas = vt.get(t.id) ?? 0;
  });

  const perfil = vPerfil.map((x) => ({
    id_sexo: x.sexo, sexo: nombre(cat.sexos, x.sexo), id_rango_edad: x.edad, rango_edad: nombre(cat.rangos, x.edad), victimas: x.total,
  }));

  const vtr = new Map(vTri.map((x) => [x.trimestre, x.total]));
  const trimestres = dTri
    .sort((a, b) => a.trimestre - b.trimestre)
    .map((x) => {
      const meses = mesesConDatos.filter((m) => cat.meses.get(m)?.id_trimestre === x.trimestre).length;
      return { id_trimestre: x.trimestre, trimestre: nombre(cat.trimestres, x.trimestre), delitos: x.total, victimas: vtr.get(x.trimestre) ?? 0, meses_con_datos: meses };
    });

  const heatmap = dEntMes.map((x) => ({ clave_ent: x.entidad, id_mes: x.mes, delitos: x.total }));

  // KPI
  const totalDelitos = dTotal[0]?.total ?? 0;
  const totalVictimas = vTotal[0]?.total ?? 0;
  const ultimo = tendencia.at(-1);
  const previo = tendencia.at(-2);
  const variacion = ultimo && previo && previo.delitos ? ((ultimo.delitos - previo.delitos) / previo.delitos) * 100 : null;
  const variacionV = ultimo && previo && previo.victimas ? ((ultimo.victimas - previo.victimas) / previo.victimas) * 100 : null;

  return {
    filtros,
    kpis: {
      total_delitos: totalDelitos,
      total_victimas: totalVictimas,
      entidad_top: entidades[0] ?? null,
      delito_top: tiposDelitos[0] ?? null,
      variacion_mensual: variacion === null ? null : {
        porcentaje: Math.round(variacion * 10) / 10,
        porcentaje_victimas: variacionV === null ? null : Math.round(variacionV * 10) / 10,
        mes: ultimo.mes,
        mes_previo: previo.mes,
        delitos: ultimo.delitos,
        delitos_previo: previo.delitos,
      },
      promedio_mensual: tendencia.length ? Math.round(totalDelitos / tendencia.length) : 0,
      tasa_delitos: tasa(totalDelitos, filtros.entidad),
      meses_con_datos: tendencia.length,
    },
    tendencia,
    entidades,
    jerarquia,
    tipos: tiposDelitos,
    perfil,
    trimestres,
    heatmap,
    meses: mesesConDatos.map((id) => ({ id_mes: id, mes: nombre(cat.meses, id) })),
  };
}

r.get(
  '/',
  asincrono(async (req, res) => {
    const filtros = leerFiltros(req.query);
    res.json(await recordar(`tablero:${JSON.stringify(filtros)}`, () => tablero(filtros)));
  }),
);

export default r;
