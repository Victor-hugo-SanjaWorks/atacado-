/**
 * Normalização e validação simples de e-mail.
 */

/**
 * @param {string} raw
 */
export function normalizeEmail(raw) {
  const s = String(raw || '')
    .trim()
    .toLowerCase();
  if (!s) return null;
  return s;
}

/**
 * @param {string} raw
 */
export function isValidEmail(raw) {
  const s = normalizeEmail(raw);
  if (!s || s.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}
