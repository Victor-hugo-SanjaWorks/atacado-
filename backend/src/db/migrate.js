/**
 * Aplica migrações SQL em ordem lexicográfica do diretório migrations/.
 * Execução idempotente: arquivos já aplicados são ignorados (tabela schema_migrations).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPool } from './pool.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

async function ensureMigrationsTable(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    );
  `);
}

async function appliedIds(client) {
  const { rows } = await client.query('SELECT id FROM schema_migrations ORDER BY id');
  return new Set(rows.map((r) => r.id));
}

/**
 * Roda migrações pendentes dentro de uma transação por arquivo.
 */
export async function runMigrations() {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await ensureMigrationsTable(client);
    const done = await appliedIds(client);
    const files = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      if (done.has(file)) continue;
      const full = path.join(MIGRATIONS_DIR, file);
      const sql = fs.readFileSync(full, 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (id) VALUES ($1)', [file]);
        await client.query('COMMIT');
        console.log('[migrate] applied', file);
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      }
    }
  } finally {
    client.release();
  }
}

// CLI: node src/db/migrate.js
const isMain = process.argv[1]?.includes('migrate.js');
if (isMain) {
  runMigrations()
    .then(() => {
      console.log('[migrate] ok');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[migrate] fail', err);
      process.exit(1);
    });
}
