/**
 * Quantidades no carrinho — decimais com vírgula (pt-BR).
 * Kg: passo 0,5. Pacote: somente inteiros.
 */

const MAX_QTY = 999;

/**
 * @param {unknown} raw
 * @returns {number}
 */
function parseQtyRaw(raw) {
  const s = String(raw ?? '')
    .trim()
    .replace(/\s/g, '')
    .replace(',', '.');
  if (!s || s === '.') return 0;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(MAX_QTY, n);
}

/**
 * @param {number} qty
 * @param {'kg'|'pack'} mode
 */
export function normalizeQtyForMode(qty, mode) {
  const n = Number(qty) || 0;
  if (mode === 'pack') return Math.max(0, Math.min(MAX_QTY, Math.round(n)));
  return Math.max(0, Math.round(Math.min(MAX_QTY, n) * 1000) / 1000);
}

/**
 * @param {unknown} raw
 * @param {'kg'|'pack'} [mode]
 * @returns {number}
 */
export function parseQtyInput(raw, mode = 'kg') {
  return normalizeQtyForMode(parseQtyRaw(raw), mode);
}

/**
 * @param {number} qty
 * @param {'kg'|'pack'} mode
 */
export function qtyStep(mode) {
  return mode === 'kg' ? 0.5 : 1;
}

/**
 * @param {number} qty
 * @param {number} delta
 * @param {'kg'|'pack'} [mode]
 */
export function clampQty(qty, delta, mode = 'kg') {
  const step = qtyStep(mode);
  const next = (Number(qty) || 0) + delta * step;
  return normalizeQtyForMode(next, mode);
}

/**
 * Converte quantidade ao trocar kg ↔ pacote.
 * @param {number} qty
 * @param {'kg'|'pack'} fromMode
 * @param {'kg'|'pack'} toMode
 * @param {number} [packWeightKg]
 */
export function convertQtyOnModeSwitch(qty, fromMode, toMode, packWeightKg) {
  const n = Number(qty) || 0;
  if (n <= 0 || fromMode === toMode) return normalizeQtyForMode(n, toMode);

  const pw = Number(packWeightKg) || 0;

  if (fromMode === 'kg' && toMode === 'pack') {
    if (pw > 0) return Math.max(1, Math.ceil(n / pw));
    return Math.max(1, Math.round(n));
  }

  if (fromMode === 'pack' && toMode === 'kg') {
    if (pw > 0) return normalizeQtyForMode(n * pw, 'kg');
    return normalizeQtyForMode(n, 'kg');
  }

  return normalizeQtyForMode(n, toMode);
}

/**
 * @param {number} qty
 */
export function formatQtyDisplay(qty) {
  const n = Number(qty) || 0;
  if (n === 0) return '';
  const s = String(n);
  return s.includes('.') ? s.replace('.', ',') : s;
}
