/**
 * Formatação e validação de CNPJ — puro (sem I/O).
 */

/**
 * @param {string} value
 */
export function normalizeCnpjDigits(value) {
  return String(value || '')
    .replace(/\D/g, '')
    .slice(0, 14);
}

/**
 * @param {string} digits
 */
export function formatCnpjDisplay(digits) {
  const d = normalizeCnpjDigits(digits);
  if (d.length === 0) return '';
  if (d.length <= 2) return d;
  if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`;
  if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
  if (d.length <= 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

/**
 * @param {string} digits
 * @returns {boolean}
 */
export function isValidCnpjChecksum(digits) {
  const d = normalizeCnpjDigits(digits);
  if (d.length !== 14) return false;
  if (/^(\d)\1+$/.test(d)) return false;
  const calc = (base) => {
    const w =
      base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    let s = 0;
    for (let i = 0; i < w.length; i++) s += parseInt(base[i], 10) * w[i];
    const r = s % 11;
    return r < 2 ? 0 : 11 - r;
  };
  if (calc(d.slice(0, 12)) !== parseInt(d[12], 10)) return false;
  return calc(d.slice(0, 13)) === parseInt(d[13], 10);
}

/**
 * Valida CNPJ digitado no cadastro (vazio = ok).
 * @param {string} raw
 * @returns {{ ok: true, digits: string } | { ok: false, message: string }}
 */
export function validateCnpjInput(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return { ok: true, digits: '' };

  const digits = normalizeCnpjDigits(trimmed);
  if (digits.length < 14) {
    const missing = 14 - digits.length;
    return {
      ok: false,
      message: `CNPJ incompleto: ${digits.length} de 14 dígitos (faltam ${missing}). Complete o número ou deixe a célula em branco.`
    };
  }
  if (!isValidCnpjChecksum(digits)) {
    return {
      ok: false,
      message: 'CNPJ com 14 dígitos, mas inválido — confira se não há número trocado ou dígito a mais.'
    };
  }
  return { ok: true, digits };
}

/**
 * @param {string} raw
 * @param {string} [lojaLabel] ex.: "488" ou "SUBWAY"
 * @returns {string|null} mensagem ou null se ok/vazio
 */
export function cnpjIssueForLoja(raw, lojaLabel = '') {
  const v = validateCnpjInput(raw);
  if (v.ok) return null;
  const prefix = lojaLabel ? `Loja ${lojaLabel}: ` : '';
  return `${prefix}${v.message}`;
}
