/** Error con código HTTP y mensaje pensado para mostrarse al usuario. */
export class ErrorApp extends Error {
  constructor(status, mensaje, detalle) {
    super(mensaje);
    this.status = status;
    this.detalle = detalle;
  }
}

export const noEncontrado = (que = 'El registro') => new ErrorApp(404, `${que} no existe o ya fue eliminado.`);

/** Envuelve un manejador async para que sus errores lleguen al middleware de errores. */
export const asincrono = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Traduce errores de MySQL a mensajes comprensibles. */
export function manejadorErrores(err, req, res, _next) {
  if (err instanceof ErrorApp) {
    return res.status(err.status).json({ error: err.message, detalle: err.detalle });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'La solicitud no tiene un formato válido.' });
  }
  const porCodigo = {
    ER_DUP_ENTRY: [409, 'Ya existe un registro con esos mismos valores.'],
    ER_ROW_IS_REFERENCED_2: [409, 'No se puede eliminar porque otros registros dependen de él.'],
    ER_NO_REFERENCED_ROW_2: [400, 'Alguno de los valores seleccionados ya no existe en los catálogos.'],
    ER_CHECK_CONSTRAINT_VIOLATED: [400, 'Algún valor no cumple las reglas de la base de datos (por ejemplo, números negativos).'],
    ER_DATA_TOO_LONG: [400, 'Algún texto es demasiado largo.'],
    ER_WARN_DATA_OUT_OF_RANGE: [400, 'Algún número está fuera del rango permitido.'],
    ER_TABLEACCESS_DENIED_ERROR: [403, 'El usuario de la base de datos no tiene permiso para esta operación.'],
  };
  const conocido = porCodigo[err?.code];
  if (conocido) return res.status(conocido[0]).json({ error: conocido[1] });
  if (['ECONNREFUSED', 'PROTOCOL_CONNECTION_LOST', 'ETIMEDOUT'].includes(err?.code)) {
    return res.status(503).json({ error: 'No hay conexión con la base de datos. Intenta de nuevo en unos segundos.' });
  }
  console.error(err);
  return res.status(500).json({ error: 'Ocurrió un error inesperado en el servidor.' });
}
