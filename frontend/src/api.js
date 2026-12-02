/** Cliente HTTP de la API: agrega el token de sesión y normaliza los errores. */
const CLAVE_TOKEN = 'delitos_token';

export const sesionGuardada = {
  leer() {
    try {
      return sessionStorage.getItem(CLAVE_TOKEN);
    } catch {
      return null;
    }
  },
  guardar(token) {
    try {
      if (token) sessionStorage.setItem(CLAVE_TOKEN, token);
      else sessionStorage.removeItem(CLAVE_TOKEN);
    } catch {
      /* almacenamiento no disponible: la sesión dura lo que la pestaña */
    }
  },
};

let tokenActual = sesionGuardada.leer();
let alExpirar = () => {};

export const configurarSesion = (token, callbackExpira) => {
  tokenActual = token;
  if (callbackExpira) alExpirar = callbackExpira;
};

export class ErrorApi extends Error {
  constructor(status, mensaje, detalle) {
    super(mensaje);
    this.status = status;
    this.detalle = detalle;
  }
}

export async function api(ruta, { metodo = 'GET', cuerpo, señal } = {}) {
  const headers = { Accept: 'application/json' };
  if (cuerpo !== undefined) headers['Content-Type'] = 'application/json';
  if (tokenActual) headers.Authorization = `Bearer ${tokenActual}`;
  let res;
  try {
    res = await fetch(`/api${ruta}`, {
      method: metodo,
      headers,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      signal: señal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ErrorApi(0, 'No hay conexión con el servidor. Revisa tu red e inténtalo de nuevo.');
  }
  const datos = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && tokenActual) alExpirar();
    throw new ErrorApi(res.status, datos.error || 'Ocurrió un error inesperado.', datos.detalle);
  }
  return datos;
}

/** Convierte un objeto de filtros en query string, omitiendo vacíos. */
export const qs = (obj) => {
  const p = new URLSearchParams();
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== '' && v !== null && v !== undefined && v !== false) p.set(k, v === true ? '1' : v);
  });
  const s = p.toString();
  return s ? `?${s}` : '';
};

/** Descarga un arreglo de objetos como CSV (con BOM para que Excel respete los acentos). */
export function descargarCsv(nombre, filas, columnas) {
  if (!filas?.length) return;
  const cols = columnas || Object.keys(filas[0]).map((k) => ({ clave: k, titulo: k }));
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lineas = [cols.map((c) => esc(c.titulo)).join(','), ...filas.map((f) => cols.map((c) => esc(f[c.clave])).join(','))];
  const blob = new Blob([`﻿${lineas.join('\n')}`], { type: 'text/csv;charset=utf-8' });
  descargarBlob(blob, `${nombre}.csv`);
}

export function descargarBlob(blob, nombreArchivo) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
