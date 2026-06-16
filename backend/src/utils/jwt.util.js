/**
 * Utilitários JWT — tokens curtos, HS256, payload mínimo (menos bytes = menos latência).
 * Claims usados:
 *  - role: 'admin' | 'buyer' | 'store_admin' | 'store_attendant'
 *  - sub: uuid do admin_users/clients/store_users (depende do role)
 */
import jwt from 'jsonwebtoken';
import { getEnv } from '../config/env.js';

const COOKIE_NAME = 'atacado_session';

/**
 * @typedef {{ role: 'admin'|'buyer'|'store_admin'|'store_attendant', sub: string, cnpj?: string, clientId?: string, maintBypass?: boolean }} AuthPayload
 */

/**
 * Assina JWT de sessão.
 * @param {AuthPayload} payload
 * @returns {string}
 */
export function signSessionToken(payload) {
  const { JWT_SECRET, JWT_EXPIRES_IN } = getEnv();
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
    algorithm: 'HS256'
  });
}

/**
 * Verifica e decodifica token (ou lança).
 * @param {string} token
 * @returns {AuthPayload}
 */
export function verifySessionToken(token) {
  const { JWT_SECRET } = getEnv();
  const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
  if (!decoded || typeof decoded !== 'object') throw new Error('invalid');
  const { role, sub } = /** @type {any} */ (decoded);
  const okRole = role === 'admin' || role === 'buyer' || role === 'store_admin' || role === 'store_attendant';
  if (!okRole || typeof sub !== 'string') {
    throw new Error('invalid claims');
  }
  return {
    role,
    sub,
    cnpj: typeof decoded.cnpj === 'string' ? decoded.cnpj : undefined,
    clientId: typeof decoded.clientId === 'string' ? decoded.clientId : undefined,
    maintBypass: decoded.maintBypass === true
  };
}

export { COOKIE_NAME };
