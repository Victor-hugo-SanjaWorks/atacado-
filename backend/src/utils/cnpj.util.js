/**
 * Validação de CNPJ (14 dígitos + dígitos verificadores) — espelha a regra do front antigo.
 * Mantida pura (sem I/O) para testes rápidos e baixa latência.
 */

/**
 * @param {string} value
 * @returns {string} só dígitos, máx 14
 */
export function normalizeCnpjDigits(value) {
  return String(value || '')
    .replace(/\D/g, '')
    .slice(0, 14);
}

/**
 * @param {string} digits
 * @returns {boolean}
 */
/** CNPJ interno estável quando a loja ainda não tem CNPJ na planilha (não exibir ao comprador). */
export function syntheticCnpjForRefCodigo(codigo) {
  return `9${String(codigo || '')
    .replace(/\D/g, '')
    .padStart(13, '0')
    .slice(-13)}`;
}

/**
 * CNPJ para UI/PDF do comprador — null se vazio ou sintético.
 * @param {string} cnpjDigits
 * @param {string|null|undefined} refCodigo
 * @returns {string|null}
 */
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

export function cnpjForBuyerDisplay(cnpjDigits, refCodigo) {
  const n = normalizeCnpjDigits(cnpjDigits || '');
  if (n.length !== 14) return null;
  if (refCodigo && n === syntheticCnpjForRefCodigo(refCodigo)) return null;
  return n;
}

/**
 * @param {string} digits
 * @returns {boolean}
 */
/**
 * @param {string} cnpjRaw
 * @param {string} [contextLabel] ex. código da loja
 * @returns {string|null} 14 dígitos ou null se vazio
 */
export function parseCnpjForStore(cnpjRaw, contextLabel = '') {
  const trimmed = String(cnpjRaw ?? '').trim();
  if (!trimmed) return null;
  const digits = normalizeCnpjDigits(trimmed);
  const prefix = contextLabel ? `Loja ${contextLabel}: ` : '';
  if (digits.length < 14) {
    const missing = 14 - digits.length;
    throw Object.assign(
      new Error(
        `${prefix}CNPJ incompleto (${digits.length}/14 dígitos, faltam ${missing}). Complete os 14 números ou deixe em branco.`
      ),
      { statusCode: 400 }
    );
  }
  if (!isValidCnpj(digits)) {
    throw Object.assign(
      new Error(`${prefix}CNPJ inválido — confira os números (dígitos verificadores não batem).`),
      { statusCode: 400 }
    );
  }
  return digits;
}

/**
 * @param {string} digits
 * @returns {boolean}
 */
export function isValidCnpj(digits) {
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
