/**
 * Gera Logo_atacado.jpg leve a partir do PNG original (rodar após trocar o logo).
 */
import sharp from 'sharp';
import { statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src =
  [path.join(root, 'public/Logo_atacado.png'), path.join(root, 'scripts/Logo_atacado.source.png')].find((p) => {
    try {
      statSync(p);
      return true;
    } catch {
      return false;
    }
  }) || path.join(root, 'public/Logo_atacado.png');
const out = path.join(root, 'public/Logo_atacado.jpg');

await sharp(src)
  .resize(400, 400, { fit: 'inside', withoutEnlargement: true })
  .jpeg({ quality: 78, mozjpeg: true })
  .toFile(out);

const kb = (statSync(out).size / 1024).toFixed(1);
console.log(`OK: ${out} (${kb} KB)`);
