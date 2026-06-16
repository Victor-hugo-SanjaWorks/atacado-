/**
 * Converte JWT_EXPIRES_IN (ex: 7d, 30d, 12h) em segundos para maxAge do cookie.
 * @param {string|number} expiresIn
 */
export function jwtExpiresToMaxAgeSeconds(expiresIn) {
  if (typeof expiresIn === 'number' && expiresIn > 0) return Math.floor(expiresIn);
  const s = String(expiresIn || '30d').trim();
  const m = s.match(/^(\d+)\s*([dhms])$/i);
  if (!m) return 30 * 24 * 60 * 60;
  const n = parseInt(m[1], 10);
  const u = m[2].toLowerCase();
  if (u === 'd') return n * 86400;
  if (u === 'h') return n * 3600;
  if (u === 'm') return n * 60;
  if (u === 's') return n;
  return 30 * 86400;
}
