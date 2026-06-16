/**
 * Utilitários estilo planilha — colar do Excel e exportar TSV.
 */

/**
 * @param {string} text
 */
export function parseTsv(text) {
  return String(text || '')
    .trim()
    .split(/\r?\n/)
    .filter((line) => line.length > 0)
    .map((line) => line.split('\t').map((c) => c.trim()));
}

/**
 * @param {string} v
 */
export function parseBoolCell(v) {
  const s = String(v ?? '')
    .trim()
    .toLowerCase();
  if (!s) return false;
  return s === 'x' || s === '1' || s === 'true' || s === 'sim' || s === 's' || s === 'yes';
}

/**
 * @param {string} text
 * @param {string[]} columnKeys ordem das colunas ao colar
 * @param {{ boolKeys?: string[] }} [opts]
 */
export function rowsFromPaste(text, columnKeys, opts = {}) {
  const grid = parseTsv(text);
  if (!grid.length || !columnKeys.length) return [];

  let start = 0;
  const first = grid[0].map((c) => c.toLowerCase());
  const looksLikeHeader = first.some(
    (cell, i) => cell && columnKeys[i] && (cell.includes(columnKeys[i].toLowerCase()) || columnKeys[i].toLowerCase().includes(cell))
  );
  if (looksLikeHeader) start = 1;

  const boolKeys = new Set(opts.boolKeys || []);

  return grid.slice(start).map((cells) => {
    /** @type {Record<string, unknown>} */
    const row = {};
    columnKeys.forEach((key, i) => {
      const raw = cells[i] ?? '';
      row[key] = boolKeys.has(key) ? parseBoolCell(raw) : raw;
    });
    return row;
  });
}

/**
 * @param {unknown} value
 * @param {string} [type]
 */
function formatCell(value, type) {
  if (type === 'bool') return value ? 'X' : '';
  if (value == null) return '';
  return String(value).replace(/\t/g, ' ');
}

/**
 * @param {string} filename
 * @param {{ key: string, label: string, type?: string }[]} columns
 * @param {object[]} rows
 */
export function downloadTsv(filename, columns, rows) {
  const header = columns.map((c) => c.label).join('\t');
  const lines = rows.map((row) => columns.map((c) => formatCell(row[c.key], c.type)).join('\t'));
  const content = `\uFEFF${header}\n${lines.join('\n')}`;
  const blob = new Blob([content], { type: 'text/tab-separated-values;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * @param {object[]} rows
 * @param {(row: object) => string} rowKeyFn
 */
export function withLocalIds(rows, rowKeyFn) {
  return rows.map((row) => {
    const key = rowKeyFn(row);
    if (key && !String(key).startsWith('new_')) return row;
    return { ...row, _localId: `new_${Date.now()}_${Math.random().toString(36).slice(2, 9)}` };
  });
}
