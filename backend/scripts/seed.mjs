/**
 * Seed idempotente — apenas usuário admin.
 * Dados operacionais vêm das planilhas: npm run db:import-ref
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import pg from 'pg';
import { getEnv } from '../src/config/env.js';

const { Pool } = pg;

async function main() {
  const { DATABASE_URL, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = getEnv();
  const pool = new Pool({ connectionString: DATABASE_URL });
  const client = await pool.connect();
  try {
    const hash = await bcrypt.hash(SEED_ADMIN_PASSWORD, 10);
    await client.query(
      `INSERT INTO admin_users (email, password_hash) VALUES ($1,$2)
       ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
      [SEED_ADMIN_EMAIL.toLowerCase(), hash]
    );

    console.log('[seed] ok — admin:', SEED_ADMIN_EMAIL);
    console.log('[seed] importe planilhas com: npm run db:import-ref');
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error('[seed] fail', e);
  process.exit(1);
});
