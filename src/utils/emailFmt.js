/**
 * @param {string} value
 */
export function normalizeEmailInput(value) {
  return String(value || '').trim().toLowerCase();
}

/**
 * @param {string} value
 * @returns {boolean}
 */
export function isValidEmailInput(value) {
  const s = normalizeEmailInput(value);
  if (!s || s.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}
