/**
 * Normaliza telefone para só dígitos (entrada do usuário).
 * @param {string} value
 */
export function normalizePhoneDigits(value) {
  return String(value || '')
    .replace(/\D/g, '')
    .slice(0, 13);
}

/**
 * Máscara progressiva — celular BR (DD) 9XXXX-XXXX.
 * Evita hífen prematuro que gerava valores como "(12) -2222" ao apagar.
 * @param {string} digits
 */
export function formatPhoneDisplay(digits) {
  const d = normalizePhoneDigits(digits);
  if (!d) return '';
  if (d.length <= 2) return d;

  if (d.startsWith('55') && d.length >= 12) {
    return `+${d.slice(0, 2)} (${d.slice(2, 4)}) ${d.slice(4, 9)}-${d.slice(9, 13)}`;
  }

  const ddd = d.slice(0, 2);
  const rest = d.slice(2);

  if (rest.length <= 5) {
    return `(${ddd}) ${rest}`;
  }

  return `(${ddd}) ${rest.slice(0, 5)}-${rest.slice(5, 9)}`;
}
