/**
 * Logins temporários durante ACCESS_LOCKED — remover este arquivo e as env MAINT_BYPASS_* quando não precisar mais.
 */
import { getEnv, isAccessLocked } from '../config/env.js';
import { getPool } from '../db/pool.js';
import { signSessionToken } from '../utils/jwt.util.js';
import * as refRepo from './reference.service.js';
import { buildBuyerDto, resolveAdminEmail } from './auth.service.js';

/**
 * @returns {boolean}
 */
export function hasMaintBypassBuyerConfig() {
  const { MAINT_BYPASS_BUYER_LOGIN, MAINT_BYPASS_BUYER_PASSWORD, MAINT_BYPASS_BUYER_CLIENT_CODIGO } =
    getEnv();
  return Boolean(
    MAINT_BYPASS_BUYER_LOGIN && MAINT_BYPASS_BUYER_PASSWORD && MAINT_BYPASS_BUYER_CLIENT_CODIGO
  );
}

/**
 * @returns {boolean}
 */
export function hasMaintBypassAdminConfig() {
  const { MAINT_BYPASS_ADMIN_LOGIN, MAINT_BYPASS_ADMIN_PASSWORD } = getEnv();
  return Boolean(MAINT_BYPASS_ADMIN_LOGIN && MAINT_BYPASS_ADMIN_PASSWORD);
}

/**
 * @returns {boolean}
 */
export function hasAnyMaintBypassConfig() {
  return hasMaintBypassBuyerConfig() || hasMaintBypassAdminConfig();
}

/**
 * @param {string} login
 * @param {string} password
 */
export async function loginMaintBypassBuyer(login, password) {
  if (!isAccessLocked() || !hasMaintBypassBuyerConfig()) return null;

  const env = getEnv();
  const loginOk = String(login || '').trim() === env.MAINT_BYPASS_BUYER_LOGIN;
  const passOk = String(password || '') === env.MAINT_BYPASS_BUYER_PASSWORD;
  if (!loginOk || !passOk) return null;

  const row = await refRepo.ensureClientFromRef(env.MAINT_BYPASS_BUYER_CLIENT_CODIGO);
  if (!row?.id) return null;

  const client = await buildBuyerDto(row);
  const token = signSessionToken({
    role: 'buyer',
    sub: row.id,
    cnpj: row.cnpj_digits,
    maintBypass: true
  });
  return { token, client };
}

/**
 * @param {string} login
 * @param {string} password
 */
export async function loginMaintBypassAdmin(login, password) {
  if (!isAccessLocked() || !hasMaintBypassAdminConfig()) return null;

  const env = getEnv();
  const loginOk = String(login || '').trim() === env.MAINT_BYPASS_ADMIN_LOGIN;
  const passOk = String(password || '') === env.MAINT_BYPASS_ADMIN_PASSWORD;
  if (!loginOk || !passOk) return null;

  const email = resolveAdminEmail(env.MAINT_BYPASS_ADMIN_EMAIL || env.SEED_ADMIN_EMAIL);
  const pool = getPool();
  const { rows } = await pool.query(
    'SELECT id FROM admin_users WHERE email = $1 AND active = true LIMIT 1',
    [email]
  );
  if (!rows[0]) return null;

  const token = signSessionToken({ role: 'admin', sub: rows[0].id, maintBypass: true });
  return { token };
}
