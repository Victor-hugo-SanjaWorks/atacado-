/**
 * Repara telefones/e-mails duplicados entre lojas (store_users + ref_cliente_telefones).
 * Uso: npm run repair:store-logins  (ou node scripts/repair-store-logins.mjs)
 */
import 'dotenv/config';
import pg from 'pg';
import { getEnv } from '../src/config/env.js';
import { repairDuplicateStoreLogins } from '../src/services/store-user.service.js';

const { Pool } = pg;

async function main() {
  const { DATABASE_URL } = getEnv();
  const pool = new Pool({ connectionString: DATABASE_URL });
  try {
    const stats = await repairDuplicateStoreLogins(pool);
    console.log('[repair] ok', stats);
  } finally {
    await pool.end();
  }
}

main().catch((e) => {
  console.error('[repair] falhou:', e);
  process.exit(1);
});
