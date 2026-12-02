/**
 * Prueba de punta a punta de la API contra la base real.
 * Ejecuta cada operación CRUD, verifica la respuesta y deja la base como estaba.
 *
 *   npm run prueba            (desde backend/; usa http://127.0.0.1:APP_HOST_PORT/api)
 *   API_URL=http://127.0.0.1:8080/api npm run prueba
 *
 * Lee ADMIN_USER, ADMIN_PASSWORD y los datos de MySQL del archivo .env.
 */
import '../src/entorno.js';
import mysql from 'mysql2/promise';

const API = process.env.API_URL || `http://127.0.0.1:${process.env.APP_HOST_PORT || 8090}/api`;
let token = null;
let ok = 0;
let fallos = 0;

async function llamar(metodo, ruta, cuerpo) {
  const res = await fetch(API + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  return { status: res.status, datos: await res.json().catch(() => ({})) };
}

function verificar(nombre, condicion, detalle = '') {
  if (condicion) {
    ok += 1;
    console.log(`  ✔ ${nombre}`);
  } else {
    fallos += 1;
    console.log(`  ✘ ${nombre} ${detalle}`);
  }
}

const seccion = (t) => console.log(`\n${t}`);

async function main() {
  const db = await mysql.createConnection({
    host: process.env.DB_HOST, port: Number(process.env.DB_PORT), user: process.env.DB_USER,
    password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
  });
  const contar = async (tabla) => (await db.query(`SELECT COUNT(*) AS n FROM ${tabla}`))[0][0].n;
  const inicial = { d: await contar('DELITOS_POR_MES'), v: await contar('VICTIMAS_POR_MES') };

  seccion('Seguridad');
  let r = await llamar('POST', '/delitos', {});
  verificar('Escribir sin sesión → 401', r.status === 401, JSON.stringify(r.datos));
  r = await llamar('POST', '/auth/login', { usuario: 'x', contrasena: 'y' });
  verificar('Credenciales incorrectas → 401', r.status === 401);
  r = await llamar('POST', '/auth/login', { usuario: process.env.ADMIN_USER, contrasena: process.env.ADMIN_PASSWORD });
  verificar('Inicio de sesión correcto → token', r.status === 200 && r.datos.token);
  token = r.datos.token;

  seccion('Lectura');
  r = await llamar('GET', '/delitos?entidad=22&q=robo&tamano=5&orden=valor&dir=desc');
  verificar('Listado de delitos con filtro, búsqueda, orden y paginación', r.status === 200 && r.datos.filas.length === 5 && r.datos.filas.every((f) => f.entidad === 'Querétaro'));
  r = await llamar('GET', '/victimas?entidad=22&sexo=2&sin_ceros=1&tamano=5');
  verificar('Listado de víctimas filtrado por sexo', r.status === 200 && r.datos.filas.every((f) => f.sexo === 'Mujer' && f.victimas_mes > 0));

  seccion('CRUD de DELITOS_POR_MES');
  const base = { clave_ent: 22, id_anio: 1, id_mes: 11, id_modalidad: 1 };
  r = await llamar('POST', '/delitos', { ...base, delitos_mes: -4 });
  verificar('Valor negativo rechazado → 400', r.status === 400, r.datos.error);
  r = await llamar('POST', '/delitos', { ...base, id_mes: 1, delitos_mes: 3 });
  verificar('Combinación existente rechazada → 409 con folio', r.status === 409 && r.datos.detalle?.idExistente, r.datos.error);
  r = await llamar('POST', '/delitos', { ...base, delitos_mes: 7 });
  verificar('Crear (Querétaro, noviembre 2026)', r.status === 201 && r.datos.registro.delitos_mes === 7);
  const idDelito = r.datos.registro?.id_delito_mes;
  r = await llamar('GET', `/delitos/${idDelito}`);
  verificar('Leer el registro creado', r.status === 200 && r.datos.mes === 'Noviembre');
  r = await llamar('PUT', `/delitos/${idDelito}`, { ...base, delitos_mes: 12 });
  verificar('Editar el valor', r.status === 200 && r.datos.registro.delitos_mes === 12);
  r = await llamar('PUT', `/delitos/${idDelito}`, { ...base, id_mes: 2, delitos_mes: 12 });
  verificar('Editar hacia una combinación ocupada → 409', r.status === 409);
  r = await llamar('DELETE', `/delitos/${idDelito}`);
  verificar('Eliminar', r.status === 200);
  r = await llamar('GET', `/delitos/${idDelito}`);
  verificar('El registro ya no existe → 404', r.status === 404);

  seccion('CRUD de VICTIMAS_POR_MES');
  const bv = { ...base, id_sexo: 2, id_rango_edad: 3 };
  r = await llamar('POST', '/victimas', { ...bv, victimas_mes: 4 });
  verificar('Crear víctima (mujer, 18 a 29 años)', r.status === 201 && r.datos.registro.sexo === 'Mujer');
  const idVictima = r.datos.registro?.id_victima_mes;
  r = await llamar('PUT', `/victimas/${idVictima}`, { ...bv, id_rango_edad: 4, victimas_mes: 6 });
  verificar('Editar perfil y valor', r.status === 200 && r.datos.registro.rango_edad === '30 a 60 años' && r.datos.registro.victimas_mes === 6);
  r = await llamar('DELETE', `/victimas/${idVictima}`);
  verificar('Eliminar', r.status === 200);

  seccion('Tablas puente creadas automáticamente');
  r = await llamar('POST', '/catalogos/anios', { anio: 2027 });
  verificar('Crear año 2027 en el catálogo', r.status === 201);
  const idAnio = r.datos.fila?.id;
  r = await llamar('POST', '/delitos', { ...base, id_anio: idAnio, id_mes: 1, delitos_mes: 1 });
  verificar('Delito en 2027 crea PERIODO_ENTIDAD y CLASIFICACION_DELITO_ESTATAL', r.status === 201 && r.datos.puentesCreados.length === 2, JSON.stringify(r.datos.puentesCreados));
  const idTmp = r.datos.registro?.id_delito_mes;
  const clasif = r.datos.registro?.id_clasificacion_estatal;
  r = await llamar('DELETE', `/catalogos/anios/${idAnio}`);
  verificar('Eliminar un año en uso → aviso 409 (no error SQL)', r.status === 409 && /en uso/.test(r.datos.error), r.datos.error);
  await llamar('DELETE', `/delitos/${idTmp}`);
  const [[{ id_periodo_entidad: idPeriodo }]] = await db.query('SELECT id_periodo_entidad FROM CLASIFICACION_DELITO_ESTATAL WHERE id_clasificacion_estatal = ?', [clasif]);
  await db.query('DELETE FROM CLASIFICACION_DELITO_ESTATAL WHERE id_clasificacion_estatal = ?', [clasif]);
  r = await llamar('DELETE', `/catalogos/periodos/${idPeriodo}`);
  verificar('Eliminar el periodo puente ya sin dependientes', r.status === 200);
  r = await llamar('DELETE', `/catalogos/anios/${idAnio}`);
  verificar('Eliminar el año 2027 ya sin dependientes', r.status === 200);

  seccion('CRUD de catálogos');
  r = await llamar('POST', '/catalogos/bienes', { bien_juridico_afectado: 'Bien de prueba' });
  verificar('Crear bien jurídico', r.status === 201);
  const idBien = r.datos.fila?.id;
  r = await llamar('POST', '/catalogos/bienes', { bien_juridico_afectado: 'Bien de prueba' });
  verificar('Nombre duplicado → 409', r.status === 409);
  r = await llamar('PUT', `/catalogos/bienes/${idBien}`, { bien_juridico_afectado: 'Bien de prueba editado' });
  verificar('Editar bien jurídico', r.status === 200 && r.datos.nombre === 'Bien de prueba editado');
  r = await llamar('POST', '/catalogos/tipos', { tipo_delito: 'Tipo de prueba', id_bien_juridico: idBien });
  verificar('Crear tipo de delito hijo (FK)', r.status === 201);
  const idTipo = r.datos.fila?.id;
  r = await llamar('DELETE', `/catalogos/bienes/${idBien}`);
  verificar('Eliminar bien con tipos dependientes → 409', r.status === 409, r.datos.error);
  r = await llamar('DELETE', `/catalogos/tipos/${idTipo}`);
  verificar('Eliminar tipo', r.status === 200);
  r = await llamar('DELETE', `/catalogos/bienes/${idBien}`);
  verificar('Eliminar bien', r.status === 200);
  r = await llamar('DELETE', '/catalogos/entidades/22');
  verificar('Eliminar Querétaro → 409 por dependientes', r.status === 409, r.datos.error);
  r = await llamar('POST', '/catalogos/entidades', { clave_ent: 40, entidad: 'Fuera de rango' });
  verificar('Clave INEGI fuera de 1-32 → 400', r.status === 400);

  seccion('Estadísticas');
  r = await llamar('GET', '/estadisticas?entidad=22&sexo=2');
  verificar('Tablero filtrado responde con todas las series', r.status === 200 && r.datos.tendencia.length === 10 && r.datos.entidades.length === 32 && r.datos.heatmap.length === 320);
  r = await llamar('GET', '/historia');
  verificar('Historia de Querétaro', r.status === 200 && r.datos.resumen.delitos > 0 && r.datos.resumen.victimas > 0);

  const final = { d: await contar('DELITOS_POR_MES'), v: await contar('VICTIMAS_POR_MES') };
  seccion('Integridad');
  verificar('La base quedó con el mismo número de filas', final.d === inicial.d && final.v === inicial.v, JSON.stringify({ inicial, final }));
  await db.end();

  console.log(`\nResultado: ${ok} pruebas correctas, ${fallos} fallidas`);
  process.exit(fallos ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
