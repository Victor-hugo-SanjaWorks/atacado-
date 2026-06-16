/**
 * Quantidades de pedido — aceita decimais (ex.: 0,5 kg).
 */

/**
 * @param {unknown} raw
 * @returns {number}
 */
export function parseOrderQty(raw, mode = 'kg') {
  const s = String(raw ?? '')
    .trim()
    .replace(/\s/g, '')
    .replace(',', '.');
  if (!s || s === '.') return 0;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return 0;
  if (mode === 'pack') return Math.max(0, Math.min(999, Math.round(n)));
  return Math.round(Math.min(999, n) * 1000) / 1000;
}

/**
 * @param {number} qty
 * @param {'kg'|'pack'} [mode]
 */
export function formatOrderQty(qty, mode = 'kg') {
  const n = Number(qty) || 0;
  const opts =
    mode === 'kg'
      ? { minimumFractionDigits: 0, maximumFractionDigits: 3 }
      : { minimumFractionDigits: 0, maximumFractionDigits: 3 };
  return n.toLocaleString('pt-BR', opts);
}
