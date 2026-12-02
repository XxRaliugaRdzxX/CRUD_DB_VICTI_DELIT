/**
 * Carga variables de entorno desde el .env de la raíz del repositorio
 * (o del directorio actual). En Docker las variables ya vienen del contenedor.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const aqui = path.dirname(fileURLToPath(import.meta.url));
for (const ruta of [path.resolve(process.cwd(), '.env'), path.resolve(aqui, '../../.env')]) {
  if (fs.existsSync(ruta)) {
    dotenv.config({ path: ruta });
    break;
  }
}

/** Carpeta del frontend compilado: PUBLIC_DIR, backend/public (Docker) o frontend/dist (local). */
export const DIR_PUBLICO =
  process.env.PUBLIC_DIR ||
  [path.resolve(aqui, '../public'), path.resolve(aqui, '../../frontend/dist')].find((d) => fs.existsSync(d)) ||
  path.resolve(aqui, '../public');
