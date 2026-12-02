import { ErrorApp } from './errores.js';

const MAX_INT = 2147483647;

/** Entero dentro de un rango; lanza 400 con un mensaje claro si no lo es. */
export function entero(valor, campo, { min = 0, max = MAX_INT, opcional = false } = {}) {
  if (valor === undefined || valor === null || valor === '') {
    if (opcional) return null;
    throw new ErrorApp(400, `El campo «${campo}» es obligatorio.`);
  }
  const n = Number(valor);
  if (!Number.isInteger(n)) throw new ErrorApp(400, `El campo «${campo}» debe ser un número entero.`);
  if (n < min) throw new ErrorApp(400, `El campo «${campo}» no puede ser menor que ${min}.`);
  if (n > max) throw new ErrorApp(400, `El campo «${campo}» no puede ser mayor que ${max.toLocaleString('es-MX')}.`);
  return n;
}

/** Texto recortado con longitud máxima. */
export function texto(valor, campo, { max = 150, opcional = false } = {}) {
  const t = typeof valor === 'string' ? valor.trim().replace(/\s+/g, ' ') : '';
  if (!t) {
    if (opcional) return null;
    throw new ErrorApp(400, `El campo «${campo}» es obligatorio.`);
  }
  if (t.length > max) throw new ErrorApp(400, `El campo «${campo}» admite como máximo ${max} caracteres.`);
  return t;
}

/** Parámetros de paginación y orden seguros (el orden se valida contra una lista blanca). */
export function paginacion(query, columnasOrden, ordenDefecto) {
  const pagina = Math.max(1, Number.parseInt(query.pagina, 10) || 1);
  const tamano = Math.min(100, Math.max(5, Number.parseInt(query.tamano, 10) || 20));
  const orden = columnasOrden[query.orden] ? query.orden : ordenDefecto;
  const dir = String(query.dir).toLowerCase() === 'asc' ? 'ASC' : 'DESC';
  return { pagina, tamano, offset: (pagina - 1) * tamano, ordenSql: `${columnasOrden[orden]} ${dir}`, orden, dir };
}

/** Entero opcional de un query string (filtros): devuelve null si no viene o no es válido. */
export const filtroEntero = (v) => {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isInteger(n) ? n : null;
};
