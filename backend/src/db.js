import mysql from 'mysql2/promise';

export const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'victimas_delitos_mexico_2026',
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
  timezone: 'Z',
  decimalNumbers: true,
});

/** Ejecuta una consulta parametrizada y devuelve solo las filas. */
export async function consultar(sql, params = []) {
  const [filas] = await pool.query(sql, params);
  return filas;
}

/** Ejecuta `fn` dentro de una transacción; hace ROLLBACK ante cualquier error. */
export async function enTransaccion(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const resultado = await fn(conn);
    await conn.commit();
    return resultado;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
