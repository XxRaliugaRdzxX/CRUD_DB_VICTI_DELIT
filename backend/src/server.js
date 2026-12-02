import { DIR_PUBLICO } from './entorno.js';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';

import { pool } from './db.js';
import { iniciarSesion, requiereSesion, verificarSecreto } from './auth.js';
import { invalidarTrasEscritura } from './cache.js';
import { asincrono, manejadorErrores } from './errores.js';
import opciones from './rutas/opciones.js';
import catalogos from './rutas/catalogos.js';
import estadisticas, { tablero } from './rutas/estadisticas.js';
import historia from './rutas/historia.js';
import modelo from './rutas/modelo.js';
import { crearRutasHechos } from './rutas/hechos.js';

verificarSecreto();

const app = express();
const PUERTO = Number(process.env.PORT || 8080);
const dirPublico = DIR_PUBLICO;

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        styleSrc: ["'self'", "'unsafe-inline'"],
        // Cloudflare Web Analytics se inyecta automáticamente en el dominio
        scriptSrc: ["'self'", 'https://static.cloudflareinsights.com'],
        connectSrc: ["'self'", 'https://cloudflareinsights.com'],
        fontSrc: ["'self'", 'data:'],
      },
    },
  }),
);
app.use(compression());
app.use(express.json({ limit: '50kb' }));

const api = express.Router();
api.use(invalidarTrasEscritura);

api.get(
  '/salud',
  asincrono(async (_req, res) => {
    await pool.query('SELECT 1');
    res.json({ ok: true });
  }),
);

const limiteLogin = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Demasiados intentos de inicio de sesión. Espera unos minutos.' } });
api.post('/auth/login', limiteLogin, (req, res, next) => {
  try {
    res.json(iniciarSesion(req.body?.usuario, req.body?.contrasena));
  } catch (err) {
    next(err);
  }
});
api.get('/auth/yo', requiereSesion, (req, res) => res.json({ usuario: req.usuario.sub }));

api.use('/opciones', opciones);
api.use('/catalogos', catalogos);
api.use('/delitos', crearRutasHechos('delitos'));
api.use('/victimas', crearRutasHechos('victimas'));
api.use('/estadisticas', estadisticas);
api.use('/historia', historia);
api.use('/modelo', modelo);
api.use((_req, res) => res.status(404).json({ error: 'Ruta de la API no encontrada.' }));

app.use('/api', api);

// Frontend compilado (SPA): cualquier ruta que no sea /api devuelve index.html
app.use(express.static(dirPublico, { maxAge: '7d', index: false }));
app.get('*', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(dirPublico, 'index.html'), (err) => err && next());
});

app.use(manejadorErrores);

app.listen(PUERTO, () => {
  console.log(`API escuchando en el puerto ${PUERTO}`);
  // Precalcula el tablero nacional para que la primera visita sea rápida
  tablero({ anio: null, entidad: null, tipo: null, sexo: null })
    .then(() => console.log('Estadísticas precalculadas'))
    .catch((e) => console.warn('No se pudieron precalcular las estadísticas:', e.message));
});
