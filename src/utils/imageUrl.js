/**
 * Valida URL de imagem de produto — evita placeholders quebrados (/1.png, vazio).
 * @param {unknown} url
 */
export function isValidProductImageUrl(url) {
  const s = String(url || '').trim();
  if (!s) return false;
  if (s === '/1.png' || s === '1.png' || s.endsWith('/1.png')) return false;
  if (s.startsWith('data:') && s.length > 30) return true;
  if (s.startsWith('http://') || s.startsWith('https://')) return true;
  if (s.startsWith('/PRODUTOS/') || s.startsWith('/produtos/')) return true;
  if (s.startsWith('/') && s.length > 2 && !s.match(/^\/\d+\.png$/i)) return true;
  return false;
}
