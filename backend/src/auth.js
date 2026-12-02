import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { ErrorApp } from './errores.js';

const DURACION = '8h';

function secreto() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) throw new Error('JWT_SECRET no está definido o es muy corto (mínimo 16 caracteres).');
  return s;
}

function igualSeguro(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/** Verifica usuario y contraseña contra las variables de entorno y emite un token. */
export function iniciarSesion(usuario, contrasena) {
  const okUsuario = igualSeguro(usuario ?? '', process.env.ADMIN_USER ?? '');
  const okContrasena = igualSeguro(contrasena ?? '', process.env.ADMIN_PASSWORD ?? '');
  if (!process.env.ADMIN_PASSWORD || !okUsuario || !okContrasena) {
    throw new ErrorApp(401, 'Usuario o contraseña incorrectos.');
  }
  const token = jwt.sign({ sub: process.env.ADMIN_USER, rol: 'admin' }, secreto(), { expiresIn: DURACION });
  return { token, usuario: process.env.ADMIN_USER };
}

/** Middleware: exige un token válido en el encabezado Authorization. */
export function requiereSesion(req, _res, next) {
  const [tipo, token] = String(req.headers.authorization || '').split(' ');
  if (tipo !== 'Bearer' || !token) {
    return next(new ErrorApp(401, 'Inicia sesión para crear, editar o eliminar información.'));
  }
  try {
    req.usuario = jwt.verify(token, secreto());
    return next();
  } catch {
    return next(new ErrorApp(401, 'Tu sesión expiró. Vuelve a iniciar sesión.'));
  }
}

export function verificarSecreto() {
  secreto();
}
