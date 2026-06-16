import { normalizeEmailInput } from './emailFmt.js';
import { formatCnpjDisplay, normalizeCnpjDigits, validateCnpjInput } from './cnpjFmt.js';
import { formatPhoneDisplay, normalizePhoneDigits } from './phoneFmt.js';

/** URL pública do app (login do comprador). */
export const APP_LOGIN_URL = 'https://at-jeronimo.app.sanjaworks.com/';

const PLACEHOLDER_EMAIL = /^loja_\d+@atacado\.local$/i;

/**
 * Identificadores que o comprador usa no login.
 * @param {object|null|undefined} loja
 * @returns {{ email: string, telefone: string, cnpj: string, hasIdentifier: boolean, missingContact: boolean }}
 */
export function resolveBuyerLoginForCredentials(loja) {
  const emailRaw = normalizeEmailInput(loja?.email);
  const email = emailRaw && !PLACEHOLDER_EMAIL.test(emailRaw) ? emailRaw : '';
  const phoneDigits = normalizePhoneDigits(loja?.telefone);
  const telefone = phoneDigits.length >= 10 ? formatPhoneDisplay(phoneDigits) : '';
  const cnpjVal = validateCnpjInput(loja?.cnpj);
  const cnpj = cnpjVal.ok ? formatCnpjDisplay(cnpjVal.digits) : '';
  const hasIdentifier = Boolean(cnpj);
  return {
    email,
    telefone,
    cnpj,
    hasIdentifier,
    missingContact: !hasIdentifier
  };
}

/**
 * Copia texto retornado pela API (log já registrado no servidor).
 * @param {string} text
 */
export async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return text;
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.left = '-9999px';
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
  return text;
}
