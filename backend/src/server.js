/**
 * Ponto de entrada HTTP: carrega env, migra DB e sobe o Fastify.
 */
import 'dotenv/config';
import { getEnv } from './config/env.js';
import { runMigrations } from './db/migrate.js';
import { buildApp } from './app.js';
import { logError, logInfo } from './utils/logger.util.js';

async function main() {
  const { PORT } = getEnv();
  await runMigrations();
  const app = await buildApp();
  await app.listen({ port: PORT, host: '0.0.0.0' });
  logInfo(`API pronta na porta ${PORT}`);
}

main().catch((err) => {
  logError('Falha ao subir servidor', err);
  process.exit(1);
});
