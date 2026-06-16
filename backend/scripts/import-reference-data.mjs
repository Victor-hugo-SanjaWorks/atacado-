/**
 * Importa as 4 planilhas CSV para o Postgres.
 * Uso: npm run db:import-ref
 */
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

const { importFromCsvDir } = await import('../src/services/reference.service.js');

importFromCsvDir(process.env.REFERENCE_DIR)
  .then((counts) => {
    console.log('Importação concluída:', counts);
    process.exit(0);
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
