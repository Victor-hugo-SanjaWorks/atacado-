/**
 * Autenticação — emite JWT em cookie httpOnly (sem localStorage no browser).
 */
import { getEnv } from '../config/env.js';
import { getPool } from '../db/pool.js';
import { COOKIE_NAME, signSessionToken } from '../utils/jwt.util.js';
import * as pwd from '../utils/password.util.js';
import * as clientRepo from './client.service.js';
import * as refRepo from './reference.service.js';
import * as storeUserService from './store-user.service.js';
import { normalizeEmail } from '../utils/email.util.js';
import { coercePhoneDigits, normalizePhoneDigits } from '../utils/phone.util.js';
import { cnpjForBuyerDisplay, normalizeCnpjDigits } from '../utils/cnpj.util.js';
import { classifyBuyerLogin } from '../utils/login-ident.util.js';
import { jwtExpiresToMaxAgeSeconds } from '../utils/session.util.js';
import {
  storeProfileCache,
  STORE_PROFILE_CACHE_MS,
  invalidateStoreProfileCache
} from './buyer-cache.util.js';

export { invalidateStoreProfileCache };

/**
 * @param {object} row
 */
function buyerToken(row) {
  return signSessionToken({
    role: 'buyer',
    sub: row.id,
    cnpj: row.cnpj_digits
  });
}

/**
 * Busca lojas vinculadas ao telefone (passo 1 do fluxo planilha).
 * @param {string} telefoneRaw
 */
export async function lookupBuyerByPhone(telefoneRaw) {
  const phone = coercePhoneDigits(telefoneRaw);
  if (phone.length < 10) return { phone: null, options: [] };
  const options = await refRepo.findClientsByPhone(phone);
  return { phone, options };
}

/**
 * Confirma loja e abre sessão comprador (passo 1 concluído).
 * @param {string} telefoneRaw
 * @param {string} clienteCodigo
 */
export async function loginBuyerByPhoneSelection(telefoneRaw, clienteCodigo) {
  const phone = coercePhoneDigits(telefoneRaw);
  if (phone.length < 10 || !clienteCodigo) return null;

  const options = await refRepo.findClientsByPhone(phone);
  const match = options.find((o) => o.clienteCodigo === String(clienteCodigo));
  if (!match) return null;

  const row = await refRepo.ensureClientFromRef(clienteCodigo);
  const client = await buildBuyerDto(row);
  return { token: buyerToken(row), client };
}

/**
 * Busca lojas pelo e-mail cadastrado (quando existir).
 * @param {string} emailRaw
 */
export async function lookupBuyerByEmail(emailRaw) {
  const email = normalizeEmail(emailRaw);
  if (!email) return { email: null, options: [] };
  const options = await refRepo.findClientsByEmail(email);
  return { email, options };
}

/**
 * Abre sessão após escolher loja (login por e-mail).
 * @param {string} emailRaw
 * @param {string} clienteCodigo
 */
export async function loginBuyerByEmailSelection(emailRaw, clienteCodigo) {
  const email = normalizeEmail(emailRaw);
  if (!email || !clienteCodigo) return null;

  const options = await refRepo.findClientsByEmail(email);
  const match = options.find((o) => o.clienteCodigo === String(clienteCodigo));
  if (!match) return null;

  const row = await refRepo.ensureClientFromRef(clienteCodigo);
  const client = await buildBuyerDto(row);
  return { token: buyerToken(row), client };
}

/**
 * Perfil leve para polling (sem UPDATE em clients a cada request).
 * @param {string} clientId
 */
export async function getStoreProfileForBuyer(clientId) {
  const hit = storeProfileCache.get(clientId);
  if (hit && Date.now() - hit.at < STORE_PROFILE_CACHE_MS) {
    return hit.profile;
  }
  const row = await clientRepo.findActiveClientById(clientId);
  if (!row) return null;
  const client = await buildBuyerDto(row, { syncRef: false });
  const profile = pickStoreProfile(client);
  storeProfileCache.set(clientId, { at: Date.now(), profile });
  return profile;
}

/**
 * @param {object} row clients row
 * @param {{ syncRef?: boolean }} [opts] syncRef=false evita UPDATE em polling
 */
export async function buildBuyerDto(row, opts = {}) {
  const syncRef = opts.syncRef !== false;
  let sessionRow = row;
  if (syncRef && row.ref_codigo) {
    const synced = await refRepo.syncActiveClientFromRef(row.ref_codigo);
    if (synced) sessionRow = synced;
  }

  let extras = null;
  if (sessionRow.ref_codigo) {
    const refMeta = await refRepo.getRefCliente(sessionRow.ref_codigo);
    const deliveryDays = await refRepo.getDeliveryDays(sessionRow.ref_codigo);
    extras = { ...(refMeta || {}), deliveryDays };
  }
  const dto = clientRepo.mapClientToDto(sessionRow, extras);
  const refCnpjRaw = extras?.cnpj_digits ? normalizeCnpjDigits(extras.cnpj_digits) : '';
  const displayCnpj = cnpjForBuyerDisplay(
    refCnpjRaw.length === 14 ? refCnpjRaw : sessionRow.cnpj_digits,
    sessionRow.ref_codigo
  );
  dto.cnpj = displayCnpj;
  if (extras?.fantasia) dto.fantasia = extras.fantasia;
  if (extras?.razao_social) dto.razaoSocial = extras.razao_social;
  // Comprador não vê metadados internos de contrato/empenho na interface.
  const { empenhoId: _e, empenhoLabel: _l, ...buyerSafe } = dto;
  return buyerSafe;
}

/**
 * Campos de loja exibidos no fluxo comprador (header / refresh).
 * @param {object} buyerDto
 */
export function pickStoreProfile(buyerDto) {
  if (!buyerDto) return null;
  return {
    cnpj: buyerDto.cnpj || null,
    fantasia: buyerDto.fantasia || null,
    razaoSocial: buyerDto.razaoSocial || null,
    refCodigo: buyerDto.refCodigo || null,
    deliveryDays: buyerDto.deliveryDays || null
  };
}

/**
 * Login admin email + senha.
 * @param {string} email
 * @param {string} password
 * @returns {Promise<{ token: string }|null>}
 */
/**
 * Tenta login comprador para um código de loja + senha.
 * @param {string} clienteCodigo
 * @param {string} password
 */
export async function loginBuyerByStorePassword(clienteCodigo, password) {
  const codigo = String(clienteCodigo || '').trim();
  if (!codigo || !password) return null;

  const ref = await refRepo.getRefCliente(codigo);
  if (!ref) return null;

  const row = await refRepo.ensureClientFromRef(codigo);
  const pool = getPool();
  const { rows } = await pool.query(
    'SELECT password_hash FROM clients WHERE id = $1 AND active = true',
    [row.id]
  );
  const hash = rows[0]?.password_hash;
  if (!hash) return null;

  const ok = await pwd.verifyPassword(password, hash);
  if (!ok) return null;

  const client = await buildBuyerDto(row);
  return { token: buyerToken(row), client };
}

/**
 * Login comprador: identificador (código, telefone ou CNPJ) + senha obrigatória.
 * @param {string} loginRaw
 * @param {string} password
 * @returns {Promise<{ token: string, client: object }|{ needsSelection: true, options: object[] }|null>}
 */
export async function loginBuyer(loginRaw, password) {
  const login = String(loginRaw || '').trim();
  const pw = String(password || '');
  if (!login || !pw) return null;

  const codigos = await refRepo.resolveBuyerCodigosByLogin(login);
  if (!codigos.length) return null;

  /** @type {{ token: string, client: object }[]} */
  const matches = [];
  for (const codigo of codigos) {
    const result = await loginBuyerByStorePassword(codigo, pw);
    if (result) matches.push(result);
  }

  if (matches.length === 1) return matches[0];

  if (matches.length > 1) {
    return {
      needsSelection: true,
      options: matches.map((m) => m.client)
    };
  }

  return null;
}

/**
 * Login gerente via CNPJ da loja + senha da loja → sessão store_admin.
 * @param {string} clienteCodigo
 * @param {string} password
 */
export async function loginGerenteByStorePassword(clienteCodigo, password) {
  const codigo = String(clienteCodigo || '').trim();
  if (!codigo || !password) return null;

  const ref = await refRepo.getRefCliente(codigo);
  if (!ref) return null;

  const row = await refRepo.ensureClientFromRef(codigo);
  const pool = getPool();
  const { rows } = await pool.query(
    'SELECT password_hash FROM clients WHERE id = $1 AND active = true',
    [row.id]
  );
  const hash = rows[0]?.password_hash;
  if (!hash) return null;

  const ok = await pwd.verifyPassword(password, hash);
  if (!ok) return null;

  const storeAdmin = await storeUserService.getActiveStoreAdminByClientId(row.id);
  if (!storeAdmin) return { noStoreAdmin: true };

  const client = await buildBuyerDto(row);
  const token = signSessionToken({
    role: 'store_admin',
    sub: storeAdmin.id,
    clientId: row.id,
    cnpj: row.cnpj_digits
  });
  return { token, client, user: storeAdmin };
}

/**
 * Login comprador unificado: e-mail/telefone → atendentes (store_users); CNPJ → gerente (store_admin).
 * @param {string} loginRaw
 * @param {string} password
 * @returns {Promise<{ token: string, client: object, user: object }|{ needsSelection: true, options: object[] }|{ noStoreAdmin: true }|{ gerenteUseCnpj: true }|null>}
 */
export async function loginComprador(loginRaw, password) {
  const login = String(loginRaw || '').trim();
  const pw = String(password || '');
  if (!login || !pw) return null;

  const kind = classifyBuyerLogin(login);

  if (kind === 'codigo') {
    return { gerenteUseCnpj: true };
  }

  if (kind === 'email' || kind === 'phone') {
    const result = await loginStoreUser(login, password);
    if (!result) return null;
    if (result.user.role === 'store_admin') return { gerenteUseCnpj: true };
    return result;
  }

  if (kind === 'cnpj') {
    const codigos = await refRepo.resolveBuyerCodigosByLogin(login);
    if (!codigos.length) return null;

    /** @type {{ token: string, client: object, user: object }[]} */
    const matches = [];
    let noStoreAdmin = false;

    for (const codigo of codigos) {
      const result = await loginGerenteByStorePassword(codigo, pw);
      if (result?.noStoreAdmin) noStoreAdmin = true;
      else if (result) matches.push(result);
    }

    if (matches.length === 1) return matches[0];

    if (matches.length > 1) {
      return {
        needsSelection: true,
        options: matches.map((m) => m.client)
      };
    }

    if (noStoreAdmin) return { noStoreAdmin: true };
    return null;
  }

  return null;
}

/**
 * Login de usuário da loja (admin da loja/atendente): e-mail ou telefone + senha.
 * @param {string} loginRaw
 * @param {string} password
 */
export async function loginStoreUser(loginRaw, password) {
  const result = await storeUserService.loginStoreUser(loginRaw, password);
  if (!result) return null;
  const row = await clientRepo.findActiveClientById(result.user.clientId);
  if (!row) return null;
  const client = await buildBuyerDto(row);
  const token = signSessionToken({
    role: result.user.role,
    sub: result.user.id,
    clientId: result.user.clientId,
    cnpj: result.cnpj
  });
  return { token, client, user: result.user };
}

/**
 * Confirma loja quando o mesmo login identifica várias unidades com a mesma senha.
 * @param {string} loginRaw
 * @param {string} clienteCodigo
 * @param {string} password
 */
export async function loginBuyerSelectStore(loginRaw, clienteCodigo, password) {
  const codigos = await refRepo.resolveBuyerCodigosByLogin(loginRaw);
  if (!codigos.includes(String(clienteCodigo))) return null;
  const result = await loginGerenteByStorePassword(clienteCodigo, password);
  if (result?.noStoreAdmin) return { noStoreAdmin: true };
  return result;
}

/**
 * Login admin: aceita "Admin" ou e-mail completo (ex.: admin@local.dev).
 * @param {string} login
 */
export function resolveAdminEmail(login) {
  const raw = String(login || '').trim();
  if (/^admin$/i.test(raw)) return 'admin@local.dev';
  return raw.toLowerCase();
}

export async function loginAdmin(login, password) {
  const email = resolveAdminEmail(login);
  const pool = getPool();
  const { rows } = await pool.query(
    'SELECT id, email, password_hash, active FROM admin_users WHERE email = $1 LIMIT 1',
    [
    email
    ]
  );
  const row = rows[0];
  if (!row || !row.active) return null;
  const ok = await pwd.verifyPassword(password, row.password_hash);
  if (!ok) return null;
  const token = signSessionToken({ role: 'admin', sub: row.id });
  return { token };
}

/**
 * Opções do cookie de sessão (segurança + compat SPA com proxy).
 * @param {import('fastify').FastifyReply} reply
 * @param {string} token
 */
export function setSessionCookie(reply, token) {
  const { NODE_ENV, JWT_EXPIRES_IN } = getEnv();
  const secure = NODE_ENV === 'production';
  const maxAge = jwtExpiresToMaxAgeSeconds(JWT_EXPIRES_IN);
  reply.setCookie(COOKIE_NAME, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure,
    maxAge
  });
}

/**
 * Renova cookie/JWT em chamadas autenticadas (sessão persistente).
 * @param {import('fastify').FastifyRequest} req
 * @param {import('fastify').FastifyReply} reply
 */
export function refreshSessionIfAuth(req, reply) {
  /** @type {any} */
  const r = req;
  if (!r.auth) return;
  const maint = r.auth.maintBypass ? { maintBypass: true } : {};
  if (r.auth.role === 'admin') {
    setSessionCookie(reply, signSessionToken({ role: 'admin', sub: r.auth.sub, ...maint }));
    return;
  }
  if (r.auth.role === 'store_admin' || r.auth.role === 'store_attendant') {
    setSessionCookie(
      reply,
      signSessionToken({
        role: r.auth.role,
        sub: r.auth.sub,
        clientId: r.auth.clientId,
        cnpj: r.auth.cnpj,
        ...maint
      })
    );
    return;
  }
  if (r.auth.role === 'buyer') {
    setSessionCookie(
      reply,
      signSessionToken({
        role: 'buyer',
        sub: r.auth.sub,
        cnpj: r.auth.cnpj,
        ...maint
      })
    );
  }
}

/**
 * Remove cookie de sessão (logout).
 * @param {import('fastify').FastifyReply} reply
 */
export function clearSessionCookie(reply) {
  const { NODE_ENV } = getEnv();
  reply.clearCookie(COOKIE_NAME, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: NODE_ENV === 'production'
  });
}
