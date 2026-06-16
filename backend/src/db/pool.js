/**
 * Pool singleton PostgreSQL (node-pg).
 * — Uma pool por processo = menos latência que abrir conexão por request.
 * — Ajuste max via env se o tráfego crescer (cuidado com RAM no PaaS).
 */
import pg from 'pg';
import { getEnv } from '../config/env.js';

const { Pool } = pg;

let pool = null;

/**
 * Retorna pool reutilizável (lazy init).
 * @returns {import('pg').Pool}
 */
export function getPool() {
  if (!pool) {
    const { DATABASE_URL } = getEnv();
    pool = new Pool({
      connectionString: DATABASE_URL,
      // Latência: poucas conexões quentes em dev; suba em produção com medida.
      max: Number(process.env.PG_POOL_MAX || 12),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 8_000
    });
    pool.on('error', (err) => {
      // Não derrubar o processo; logar para observabilidade.
      console.error('[pg] idle client error', err.message);
    });
  }
  return pool;
}

/**
 * Encerra pool (testes / shutdown gracioso).
 */
export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
