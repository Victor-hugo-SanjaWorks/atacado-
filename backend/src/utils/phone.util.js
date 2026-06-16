/**
 * Normalização de telefone — sempre retorna string (nunca null/undefined).
 * Contrato: coercePhoneDigits(x).length é sempre seguro.
 */

/**
 * @param {unknown} raw
 * @returns {string}
 */
export function normalizePhoneDigits(raw) {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.length < 8) return '';
  return digits;
}

/**
 * Alias explícito — garante string mesmo se normalizePhoneDigits mudar no futuro.
 * @param {unknown} raw
 * @returns {string}
 */
export function coercePhoneDigits(raw) {
  const out = normalizePhoneDigits(raw);
  return typeof out === 'string' ? out : '';
}

/**
 * @param {unknown} raw
 * @returns {number}
 */
export function phoneDigitsLen(raw) {
  return coercePhoneDigits(raw).length;
}

/**
 * Telefone válido para login de atendente (DDD + número).
 * @param {unknown} raw
 */
export function isUsableLoginPhone(raw) {
  return phoneDigitsLen(raw) >= 10;
}

/**
 * Parse de campo telefone em formulários/API.
 * @param {unknown} raw
 * @param {{ skipIfUndefined?: boolean }} [opts]
 * @returns {{ provided: boolean, digits: string|null, invalid: boolean }}
 */
export function parsePhoneField(raw, opts = {}) {
  if (opts.skipIfUndefined && raw === undefined) {
    return { provided: false, digits: null, invalid: false };
  }
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) {
    return { provided: true, digits: '', invalid: false };
  }
  const digits = coercePhoneDigits(raw);
  if (digits.length < 10) {
    return { provided: true, digits: null, invalid: true };
  }
  return { provided: true, digits, invalid: false };
}
