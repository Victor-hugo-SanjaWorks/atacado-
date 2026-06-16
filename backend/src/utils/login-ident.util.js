/**
 * Classifica o identificador de login do comprador (código, telefone ou CNPJ).
 */

/**
 * @param {string} loginRaw
 * @returns {'email'|'cnpj'|'phone'|'codigo'|null}
 */
export function classifyBuyerLogin(loginRaw) {
  const raw = String(loginRaw || '').trim();
  if (!raw) return null;
  if (raw.includes('@')) return 'email';
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 14) return 'cnpj';
  if (digits.length >= 10) return 'phone';
  return 'codigo';
}
