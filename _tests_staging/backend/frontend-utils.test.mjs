/**
 * Lógica espelhada do front (imageUrl, csvParse) — apagar _tests_staging após aprovar.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

function isValidProductImageUrl(url) {
  const s = String(url || '').trim();
  if (!s) return false;
  if (s === '/1.png' || s === '1.png' || s.endsWith('/1.png')) return false;
  if (s.startsWith('data:') && s.length > 30) return true;
  if (s.startsWith('http://') || s.startsWith('https://')) return true;
  if (s.startsWith('/PRODUTOS/') || s.startsWith('/produtos/')) return true;
  if (s.startsWith('/') && s.length > 2 && !s.match(/^\/\d+\.png$/i)) return true;
  return false;
}

function csvToMatrix(csv, sep = ';') {
  const lines = String(csv || '').split(/\r?\n/).filter((l, i, arr) => i < arr.length - 1 || l.length > 0);
  return lines.map((line) => {
    const row = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') inQuotes = false;
        else cur += ch;
      } else if (ch === '"') inQuotes = true;
      else if (ch === sep) {
        row.push(cur);
        cur = '';
      } else cur += ch;
    }
    row.push(cur);
    return row;
  });
}

describe('isValidProductImageUrl (espelho front)', () => {
  it('rejeita /1.png e vazio', () => {
    assert.equal(isValidProductImageUrl(''), false);
    assert.equal(isValidProductImageUrl('/1.png'), false);
  });

  it('aceita URL real', () => {
    assert.equal(isValidProductImageUrl('/PRODUTOS/TOMATE.jpg'), true);
  });
});

describe('csvToMatrix (espelho front)', () => {
  it('parseia linhas com ;', () => {
    assert.deepEqual(csvToMatrix('a;b\r\nc;d'), [
      ['a', 'b'],
      ['c', 'd']
    ]);
  });
});
