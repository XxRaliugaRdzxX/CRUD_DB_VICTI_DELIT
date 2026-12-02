<p align="center">
  <img src="docs/logo.jpeg" alt="Logotipo" width="140" />
</p>

<h1 align="center">Software estadístico de víctimas y hechos delictivos en Querétaro, México</h1>

<p align="center">
  Aplicación web sobre una base de datos MySQL normalizada con los datos abiertos del SESNSP 2026:<br/>
  <strong>CRUD</strong> completo, <strong>tablero de estadísticas</strong>, <strong>storytelling</strong> sobre Querétaro y documentación visual del <strong>modelo de datos</strong>.
</p>

<p align="center">
  <a href="https://delitos.cardenal-shekers.online"><strong>delitos.cardenal-shekers.online</strong></a>
</p>

![Historia de Querétaro](docs/capturas/historia.png)

---

## Contenido

- [Qué hace](#qué-hace)
- [Datos](#datos)
- [Modelo de datos](#modelo-de-datos)
- [Tecnologías](#tecnologías)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Instalación local](#instalación-local)
- [Demostración de cada operación](#demostración-de-cada-operación)
- [Pruebas](#pruebas)
- [Publicación con Cloudflare Tunnel](#publicación-con-cloudflare-tunnel)
- [Seguridad](#seguridad)
- [Créditos](#créditos)

## Qué hace

| Sección | Para qué sirve |
|---|---|
| **Historia** | Recorrido narrativo en 6 capítulos sobre Querétaro frente al país: dónde, qué, cuándo, a quién y la vida. Todas las cifras se calculan en vivo desde la base. |
| **Estadísticas** | Tablero con KPI, tendencia mensual, mapa coroplético de México, ranking de entidades, treemap por bien jurídico, pirámide de víctimas, comparativo trimestral y mapa de calor entidad × mes. Filtros globales (año, entidad, tipo de delito, sexo) y exportación a PNG y CSV. |
| **Delitos / Víctimas** | CRUD de `DELITOS_POR_MES` y `VICTIMAS_POR_MES` con búsqueda, filtros, orden y paginación en el servidor. Formularios con selects en cascada (bien jurídico › tipo › subtipo › modalidad); el backend resuelve o crea las filas puente. |
| **Catálogos** | CRUD de los 10 catálogos y de las tablas puente. Si un registro tiene dependientes, se muestra un aviso claro en lugar de un error SQL. |
| **Modelo de datos** | Proceso de diseño, entidades y atributos, diagrama E-R (Chen) y modelo relacional interactivos, normalización, diccionario de datos leído de `information_schema` y SQL. |

La consulta es pública; **crear, editar y eliminar requiere iniciar sesión** con la cuenta de administración definida en `.env`.

## Datos

| Archivo | Fuente | Contenido |
|---|---|---|
| `RNID-Delitos_Estatal-2026-oct2026.csv` | SESNSP, datos abiertos | Delitos del fuero común por entidad, clasificación y mes |
| `RNID-Víctimas_Estatal-2026-oct2026.csv` | SESNSP, datos abiertos | Víctimas por entidad, clasificación, sexo, rango de edad y mes |

- **Periodo:** enero a octubre de 2026 (corte de octubre; noviembre y diciembre sin registro).
- **Volumen:** 36,480 filas de delitos (1,684,963 delitos) y 656,640 filas de víctimas (1,825,948 víctimas) para las 32 entidades.
- **Complemento de víctimas:** el script original (`01_esquema_y_datos.sql`) solo traía víctimas de las entidades 1 a 16, porque se generó a partir de una parte del archivo (`_P2.xlsx`). Descargamos el archivo oficial completo y, con `database/etl/complementar_victimas.py`, verificamos que las 326,640 filas existentes coincidieran una por una con la fuente (0 diferencias). Después generamos `03_complemento_victimas.sql` con las 330,000 filas faltantes. Solo son datos: la estructura no cambia.
- **Tasas por cada 100 mil habitantes:** usan la población del Censo de Población y Vivienda 2020 del INEGI (`backend/src/poblacion.js`). Es un dato de referencia externo a la base.

## Modelo de datos

15 tablas en MySQL 8 (InnoDB, utf8mb4), normalizadas hasta 3FN:

- **Catálogos (10):** `ENTIDAD`, `ANIO`, `TRIMESTRE`, `MES`, `BIEN_JURIDICO_AFECTADO`, `TIPO_DELITO`, `SUBTIPO_DELITO`, `MODALIDAD`, `SEXO`, `RANGO_EDAD`.
- **Tablas puente (3):** `PERIODO_ENTIDAD` (entidad × año), `CLASIFICACION_DELITO_ESTATAL` (periodo × modalidad, el enlace común entre ambos datasets) y `PERFIL_VICTIMA` (sexo × rango de edad).
- **Hechos (2):** `DELITOS_POR_MES` y `VICTIMAS_POR_MES` en formato largo.
- **Vistas (2):** `v_delitos_consolidado` y `v_victimas_consolidado` (`database/02_vistas.sql`).

| Diagrama E-R (Chen) | Modelo relacional |
|---|---|
| ![Chen](docs/capturas/diagrama_chen.png) | ![MER](docs/capturas/modelo_relacional.png) |

Los diagramas originales están en [`docs/diagramas/`](docs/diagramas/).

## Tecnologías

- **Base de datos:** MySQL 8.0 con vistas, llaves foráneas `ON UPDATE CASCADE ON DELETE RESTRICT`, `UNIQUE`, `CHECK` y un usuario de aplicación con privilegios mínimos.
- **Backend:** Node.js y Express, con `mysql2` (consultas parametrizadas y transacciones), JWT, helmet y rate limit.
- **Frontend:** React 18 y Vite, con ECharts (gráficas y mapa), lucide (íconos), Inter y Poppins.
- **Despliegue:** Docker Compose (MySQL + app) y Cloudflare Tunnel.

## Estructura del repositorio

```
.
├── backend/                 API REST (Express)
│   ├── src/
│   │   ├── rutas/           opciones, hechos (delitos/víctimas), catálogos, estadísticas, historia, modelo
│   │   ├── agregados.js     consultas agregadas con solo los JOIN necesarios
│   │   ├── puentes.js       resolución/creación de tablas puente dentro de la transacción
│   │   └── ...              auth, caché, validación, errores, población
│   └── scripts/prueba_crud.mjs   prueba de punta a punta contra la base real
├── frontend/                React + Vite
│   └── src/
│       ├── paginas/         Historia, Estadisticas, Hechos, Catalogos, Modelo
│       ├── diagramas/       diagrama Chen y modelo relacional (SVG)
│       └── componentes/     layout, tabla, gráfica, modales, toasts
├── database/
│   ├── 01_esquema_y_datos.sql      estructura + datos originales
│   ├── 02_vistas.sql               vistas consolidadas
│   ├── 03_complemento_victimas.sql víctimas de las entidades faltantes
│   └── etl/complementar_victimas.py
├── deploy/                  configuración de MySQL y del túnel
├── docs/                    diagramas, logo y capturas
├── docker-compose.yml
├── Dockerfile
└── .env.example
```

## Instalación local

### Opción A: Docker (recomendada)

Requisitos: Docker y Docker Compose.

```bash
git clone https://github.com/XxRaliugaRdzxX/CRUD_DB_VICTI_DELIT.git
cd CRUD_DB_VICTI_DELIT
cp .env.example .env        # cambia todas las contraseñas y JWT_SECRET
docker compose up -d --build
```

La primera vez, MySQL carga los scripts de `database/` en orden y crea el usuario de la aplicación (tarda de 2 a 4 minutos). Después:

- Aplicación: <http://localhost:8090>
- MySQL para **MySQL Workbench**: host `127.0.0.1`, puerto `3307`, usuario `root` (contraseña `MYSQL_ROOT_PASSWORD`) o `app_delitos` (contraseña `DB_PASSWORD`).

### Opción B: MySQL Workbench + Node.js

Requisitos: MySQL 8, MySQL Workbench y Node.js 18 o superior.

1. **Crear la base.** En Workbench abre y ejecuta, en este orden, `database/01_esquema_y_datos.sql`, `02_vistas.sql` y `03_complemento_victimas.sql` (*File › Open SQL Script* y luego el rayo ⚡). Los archivos son grandes; si Workbench tarda, usa la terminal:
   ```bash
   mysql -u root -p --default-character-set=utf8mb4 < database/01_esquema_y_datos.sql
   mysql -u root -p --default-character-set=utf8mb4 < database/02_vistas.sql
   mysql -u root -p --default-character-set=utf8mb4 < database/03_complemento_victimas.sql
   ```
   > Usa siempre `utf8mb4`: si el cliente lee el script como latin1, los acentos quedan dañados («QuerÃ©taro»).
2. **Crear el usuario de la aplicación** (en Workbench):
   ```sql
   CREATE USER 'app_delitos'@'localhost' IDENTIFIED BY 'tu_contraseña';
   GRANT SELECT, INSERT, UPDATE, DELETE, SHOW VIEW ON victimas_delitos_mexico_2026.* TO 'app_delitos'@'localhost';
   ```
3. **Configurar** `cp .env.example .env` y ajustar `DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_USER`, `DB_PASSWORD`, `ADMIN_PASSWORD` y `JWT_SECRET`.
4. **Compilar y arrancar:**
   ```bash
   cd frontend && npm install && npm run build && cd ..
   cd backend && npm install && npm start
   ```
   Abre <http://localhost:8080>.

Para desarrollar con recarga en caliente: `npm run dev` en `backend/` y en otra terminal `npm run dev` en `frontend/` (<http://localhost:5173>, con el proxy de `/api` hacia el puerto 8080).

## Demostración de cada operación

| # | Operación | Cómo probarla | Captura |
|---|---|---|---|
| 1 | Iniciar sesión | Clic en **Iniciar sesión** (o en cualquier botón de edición) y entra con `ADMIN_USER` / `ADMIN_PASSWORD`. | [01](docs/capturas/01_login.png) |
| 2 | Validación en cliente | En **Delitos › Nuevo registro**, pulsa *Crear registro* con el formulario vacío. | [02](docs/capturas/02_validacion_cliente.png) |
| 3 | Crear con selects en cascada | Elige entidad, año, mes, bien jurídico › tipo › subtipo › modalidad y la cantidad. | [03](docs/capturas/03_formulario_cascada.png) · [04](docs/capturas/04_creado_toast.png) |
| 4 | Leer, buscar, filtrar y paginar | Usa la búsqueda, los filtros, los encabezados ordenables y la paginación. | [08](docs/capturas/08_victimas_filtros.png) |
| 5 | Editar | Ícono de lápiz en una fila › cambia el valor › *Guardar cambios*. | — |
| 6 | Combinación duplicada | Edita o crea un registro con una combinación que ya existe: aparece el aviso con un botón para abrir ese folio. | [05](docs/capturas/05_duplicado.png) |
| 7 | Eliminar con confirmación | Ícono de bote de basura › revisa el resumen › *Eliminar*. | [06](docs/capturas/06_confirmar_eliminar.png) · [07](docs/capturas/07_eliminado.png) |
| 8 | Catálogo con dependientes | **Catálogos › Entidades** › eliminar *Querétaro*: aviso de integridad referencial en lugar de un error SQL. | [09](docs/capturas/09_catalogo_en_uso.png) |
| 9 | Tablas puente automáticas | Agrega el año 2027 en **Catálogos › Años** y crea un delito en 2027: el aviso indica que se crearon `PERIODO_ENTIDAD` y `CLASIFICACION_DELITO_ESTATAL`. | — |
| 10 | Tablero filtrado | **Estadísticas › Ver Querétaro**, o clic en el mapa o el ranking. | [10](docs/capturas/10_estadisticas_queretaro.png) |

![Tablero de estadísticas](docs/capturas/estadisticas.png)

## Pruebas

`backend/scripts/prueba_crud.mjs` ejecuta 33 verificaciones contra la base real y la deja exactamente como estaba: seguridad, lectura, CRUD de delitos y víctimas, creación automática de puentes, catálogos con dependientes, estadísticas e integridad.

```bash
cd backend
npm run prueba                                   # contra Docker (puerto APP_HOST_PORT)
API_URL=http://127.0.0.1:8080/api npm run prueba # contra la opción B
```

> Para correrla desde tu equipo contra el MySQL de Docker, pon `DB_PORT=3307` en `.env`, porque el script también consulta la base directamente.

## Publicación con Cloudflare Tunnel

```bash
cloudflared tunnel create delitos
cloudflared tunnel route dns delitos delitos.tu-dominio.com
```

1. Copia el ID del túnel en `deploy/cloudflared/config.yml` y ajusta el `hostname`.
2. En `.env`, define `CF_CREDENTIALS_FILE` con la ruta absoluta al JSON de credenciales (fuera del repositorio).
3. Levanta el perfil de publicación: `docker compose --profile publicar up -d`.

## Seguridad

- Consultas 100 % parametrizadas; los nombres de columnas para ordenar se validan contra una lista blanca.
- Transacciones con `SELECT … FOR UPDATE` al resolver las tablas puente.
- El usuario de la base solo tiene permisos DML; la app no puede alterar la estructura.
- Escrituras protegidas con JWT (8 h); el login tiene límite de intentos y comparación en tiempo constante.
- Cabeceras de seguridad (helmet + CSP), MySQL y la app expuestos solo en `127.0.0.1`, y secretos fuera del repositorio.

## Créditos

**Dan Aguilar**: diseño de la base de datos, desarrollo y despliegue.

Fuentes:
- Secretariado Ejecutivo del Sistema Nacional de Seguridad Pública (SESNSP), datos abiertos de incidencia delictiva, metodología RNID 2026.
- INEGI, Censo de Población y Vivienda 2020 (población por entidad para las tasas).
- Límites estatales de México en GeoJSON: [strotgen/mexico-leaflet](https://github.com/strotgen/mexico-leaflet), simplificado.
