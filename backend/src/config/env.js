/**
 * Carrega e valida variáveis de ambiente no boot.
 * — Falhar cedo evita API “meia boca” em produção sem JWT_SECRET etc.
 */
import 'dotenv/config';

let cached = null;

/**
 * @typedef {object} AppEnv
 * @property {string} NODE_ENV
 * @property {number} PORT
 * @property {string} FRONTEND_ORIGIN
 * @property {string} DATABASE_URL
 * @property {string} JWT_SECRET
 * @property {string} JWT_EXPIRES_IN
 * @property {string} SEED_ADMIN_EMAIL
 * @property {string} SEED_ADMIN_PASSWORD
 * @property {boolean} ACCESS_LOCKED
 * @property {string} ACCESS_LOCK_MESSAGE
 * @property {string} MAINT_BYPASS_BUYER_LOGIN
 * @property {string} MAINT_BYPASS_BUYER_PASSWORD
 * @property {string} MAINT_BYPASS_BUYER_CLIENT_CODIGO
 * @property {string} MAINT_BYPASS_ADMIN_LOGIN
 * @property {string} MAINT_BYPASS_ADMIN_PASSWORD
 * @property {string} MAINT_BYPASS_ADMIN_EMAIL
 */

/**
 * Lê env com defaults seguros só para desenvolvimento.
 * @returns {AppEnv}
 */
export function getEnv() {
  if (cached) return cached;

  const NODE_ENV = process.env.NODE_ENV || 'development';
  const PORT = Number(process.env.PORT || 3333);
  const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
  const DATABASE_URL = process.env.DATABASE_URL || '';
  const JWT_SECRET = process.env.JWT_SECRET || '';
  const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
  const SEED_ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@local.dev';
  const SEED_ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'change-me';
  const ACCESS_LOCKED = ['1', 'true', 'yes', 'on'].includes(
    String(process.env.ACCESS_LOCKED || '').trim().toLowerCase()
  );
  const ACCESS_LOCK_MESSAGE =
    process.env.ACCESS_LOCK_MESSAGE?.trim() ||
    'Sistema fazendo upload de atualizações. Volte em instantes — obrigado pela compreensão.';
  const MAINT_BYPASS_BUYER_LOGIN = process.env.MAINT_BYPASS_BUYER_LOGIN?.trim() || '';
  const MAINT_BYPASS_BUYER_PASSWORD = process.env.MAINT_BYPASS_BUYER_PASSWORD || '';
  const MAINT_BYPASS_BUYER_CLIENT_CODIGO = process.env.MAINT_BYPASS_BUYER_CLIENT_CODIGO?.trim() || '';
  const MAINT_BYPASS_ADMIN_LOGIN = process.env.MAINT_BYPASS_ADMIN_LOGIN?.trim() || '';
  const MAINT_BYPASS_ADMIN_PASSWORD = process.env.MAINT_BYPASS_ADMIN_PASSWORD || '';
  const MAINT_BYPASS_ADMIN_EMAIL = process.env.MAINT_BYPASS_ADMIN_EMAIL?.trim() || '';

  if (!DATABASE_URL) {
    throw new Error('DATABASE_URL é obrigatório');
  }
  if (!JWT_SECRET || JWT_SECRET.length < 16) {
    throw new Error('JWT_SECRET deve ter pelo menos 16 caracteres');
  }

  cached = {
    NODE_ENV,
    PORT,
    FRONTEND_ORIGIN,
    DATABASE_URL,
    JWT_SECRET,
    JWT_EXPIRES_IN,
    SEED_ADMIN_EMAIL,
    SEED_ADMIN_PASSWORD,
    ACCESS_LOCKED,
    ACCESS_LOCK_MESSAGE,
    MAINT_BYPASS_BUYER_LOGIN,
    MAINT_BYPASS_BUYER_PASSWORD,
    MAINT_BYPASS_BUYER_CLIENT_CODIGO,
    MAINT_BYPASS_ADMIN_LOGIN,
    MAINT_BYPASS_ADMIN_PASSWORD,
    MAINT_BYPASS_ADMIN_EMAIL
  };
  return cached;
}

/** @returns {boolean} */
export function isAccessLocked() {
  return getEnv().ACCESS_LOCKED;
}
