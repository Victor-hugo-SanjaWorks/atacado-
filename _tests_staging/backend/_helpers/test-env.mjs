/**
 * Variáveis mínimas para testes de integração (Fastify + Postgres).
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const backendRoot = join(here, '../../../backend');

/**
 * Lê backend/.env sem sobrescrever variáveis já definidas no shell.
 */
export function loadTestEnv() {
  const envPath = join(backendRoot, '.env');
  if (existsSync(envPath)) {
    const raw = readFileSync(envPath, 'utf8');
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq < 1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  }

  process.env.NODE_ENV ||= 'test';
  process.env.JWT_SECRET ||= 'test-jwt-secret-32chars-min!!';
  process.env.JWT_EXPIRES_IN ||= '7d';
  process.env.FRONTEND_ORIGIN ||= 'http://localhost:5173';
  process.env.EXPORT_DIR ||= '/tmp/atacado-test-exports';
  process.env.TRUST_PROXY ||= '0';

  if (!process.env.DATABASE_URL && process.env.TEST_DATABASE_URL) {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  }
}

/** @returns {boolean} */
export function hasDatabase() {
  const url = process.env.DATABASE_URL || '';
  return Boolean(url.startsWith('postgres'));
}
