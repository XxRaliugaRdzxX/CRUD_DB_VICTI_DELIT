/**
 * Caché en memoria para consultas agregadas (estadísticas e historia).
 * Se vacía completa cada vez que se crea, edita o elimina un registro,
 * así las gráficas siempre reflejan el estado real de la base.
 */
const almacen = new Map();
const LIMITE = 300;

export async function recordar(clave, fn) {
  if (almacen.has(clave)) return almacen.get(clave);
  const promesa = fn();
  almacen.set(clave, promesa);
  if (almacen.size > LIMITE) almacen.delete(almacen.keys().next().value);
  try {
    return await promesa;
  } catch (err) {
    almacen.delete(clave);
    throw err;
  }
}

export function invalidar() {
  almacen.clear();
}

/** Middleware: invalida la caché después de cualquier escritura exitosa. */
export function invalidarTrasEscritura(req, res, next) {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    res.on('finish', () => {
      if (res.statusCode < 400) invalidar();
    });
  }
  next();
}
