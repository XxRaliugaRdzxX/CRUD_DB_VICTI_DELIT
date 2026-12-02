#!/bin/bash
# Crea el usuario de la aplicación con privilegios mínimos (solo DML sobre la BD).
# Lo ejecuta la imagen oficial de MySQL la primera vez que inicializa el volumen.
set -euo pipefail
mysql -uroot -p"${MYSQL_ROOT_PASSWORD}" <<SQL
CREATE USER IF NOT EXISTS '${DB_USER}'@'%' IDENTIFIED BY '${DB_PASSWORD}';
GRANT SELECT, INSERT, UPDATE, DELETE, SHOW VIEW
  ON \`victimas_delitos_mexico_2026\`.* TO '${DB_USER}'@'%';
FLUSH PRIVILEGES;
SQL
