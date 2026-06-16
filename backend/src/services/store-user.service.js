/**
 * Usuários de loja: autenticação e CRUD por escopo da loja.
 */
import { getPool } from '../db/pool.js';
import * as pwd from '../utils/password.util.js';
import {
  coercePhoneDigits,
  isUsableLoginPhone,
  normalizePhoneDigits,
  parsePhoneField
} from '../utils/phone.util.js';
import { isValidEmail, normalizeEmail } from '../utils/email.util.js';
import {
  encryptPasswordForCopy,
  storePasswordCopyEnc,
  storeUserPasswordCopyEnc
} from '../utils/credential-vault.util.js';

const PLACEHOLDER_EMAIL = /^loja_\d+@atacado\.local$/i;

/**
 * @param {string|null|undefined} email
 */
function isPlaceholderEmail(email) {
  return PLACEHOLDER_EMAIL.test(String(email || ''));
}

/**
 * @param {object} row
 * @param {'email'|'phone'} kind
 */
export function storeUserLoginConflictMessage(row, kind) {
  const loja = row.loja_label || row.ref_codigo || 'outra loja';
  const who = row.name || 'outro funcionário';
  const cod = row.ref_codigo ? ` (cód. ${row.ref_codigo})` : '';
  if (kind === 'email') {
    return `Este e-mail já está em uso por ${who} na loja ${loja}${cod}. Cada login precisa ser único — mesmo entre lojas diferentes.`;
  }
  return `Este telefone já está em uso por ${who} na loja ${loja}${cod}. Cada login precisa ser único — mesmo entre lojas diferentes.`;
}

/**
 * @param {import('pg').Pool|import('pg').PoolClient} db
 * @param {{ email?: string|null, phone?: string|null, excludeUserId?: string|null }} opts
 */
export async function findStoreUserLoginConflict(db, opts = {}) {
  const normEmail =
    opts.email && isValidEmail(normalizeEmail(opts.email)) ? normalizeEmail(opts.email) : null;
  const phoneDigits = opts.phone ? coercePhoneDigits(opts.phone) : '';
  const normPhone = phoneDigits.length >= 10 ? phoneDigits : null;

  if ((!normEmail || isPlaceholderEmail(normEmail)) && !normPhone) return null;

  const conditions = [];
  const params = [opts.excludeUserId || null];
  let idx = 2;

  if (normEmail && !isPlaceholderEmail(normEmail)) {
    conditions.push(`lower(trim(su.email)) = $${idx}`);
    params.push(normEmail);
    idx += 1;
  }
  if (normPhone) {
    conditions.push(`(su.role = 'store_attendant' AND su.phone_digits = $${idx})`);
    params.push(normPhone);
    idx += 1;
  }
  if (!conditions.length) return null;

  const { rows } = await db.query(
    `SELECT su.id, su.name, su.role, su.email, su.phone_digits, cl.ref_codigo,
            COALESCE(NULLIF(trim(rc.fantasia), ''), NULLIF(trim(rc.razao_social), ''), cl.ref_codigo) AS loja_label
     FROM store_users su
     JOIN clients cl ON cl.id = su.client_id
     LEFT JOIN ref_clientes rc ON rc.codigo = cl.ref_codigo
     WHERE su.active = true
       AND ($1::uuid IS NULL OR su.id <> $1::uuid)
       AND (${conditions.join(' OR ')})
     LIMIT 1`,
    params
  );
  return rows[0] || null;
}

/**
 * @param {import('pg').Pool|import('pg').PoolClient} db
 * @param {{ email?: string|null, phone?: string|null, excludeUserId?: string|null }} opts
 */
export async function assertStoreUserLoginUnique(db, opts = {}) {
  const conflict = await findStoreUserLoginConflict(db, opts);
  if (!conflict) return;

  const normEmail =
    opts.email && isValidEmail(normalizeEmail(opts.email)) ? normalizeEmail(opts.email) : null;
  const normPhoneRaw = opts.phone ? coercePhoneDigits(opts.phone) : '';
  const normPhone = normPhoneRaw.length >= 10 ? normPhoneRaw : '';
  let kind = 'phone';
  if (
    normEmail &&
    !isPlaceholderEmail(normEmail) &&
    conflict.email &&
    normalizeEmail(conflict.email) === normEmail
  ) {
    kind = 'email';
  }
  throw Object.assign(new Error(storeUserLoginConflictMessage(conflict, kind)), { statusCode: 409 });
}

/**
 * @param {import('pg').Pool|import('pg').PoolClient} db
 * @param {string} refCodigo
 */
export async function getActiveStoreAdminIdByRefCodigo(db, refCodigo) {
  const codigo = String(refCodigo || '').trim();
  if (!codigo) return null;
  const { rows } = await db.query(
    `SELECT su.id
     FROM store_users su
     JOIN clients cl ON cl.id = su.client_id
     WHERE cl.ref_codigo = $1 AND su.role = 'store_admin' AND su.active = true
     LIMIT 1`,
    [codigo]
  );
  return rows[0]?.id || null;
}

/**
 * @param {string} refCodigo
 * @param {string|null|undefined} phoneRaw
 */
export async function syncStoreAdminLoginPhone(refCodigo, phoneRaw) {
  const codigo = String(refCodigo || '').trim();
  if (!codigo) return;

  const phone = phoneRaw ? coercePhoneDigits(phoneRaw) : '';
  const pool = getPool();
  const adminId = await getActiveStoreAdminIdByRefCodigo(pool, codigo);
  if (!adminId) return;

  if (phone && phone.length >= 10) {
    await pool.query(`UPDATE store_users SET phone_digits = $2, updated_at = now() WHERE id = $1`, [
      adminId,
      phone
    ]);
    return;
  }

  await pool.query(`UPDATE store_users SET phone_digits = NULL, updated_at = now() WHERE id = $1`, [
    adminId
  ]);
}

/**
 * @param {Error} e
 */
export function mapPgStoreUserLoginError(e) {
  if (e?.code !== '23505') return e;
  const hint = String(e.constraint || e.detail || '');
  if (hint.includes('uq_store_users_email')) {
    return Object.assign(
      new Error('Este e-mail já está em outro cadastro ativo. Cada login precisa ser único.'),
      { statusCode: 409 }
    );
  }
  if (hint.includes('uq_store_users_phone') || hint.includes('uq_store_users_phone_attendant')) {
    return Object.assign(
      new Error('Este telefone já está em outro cadastro ativo. Cada login precisa ser único.'),
      { statusCode: 409 }
    );
  }
  return e;
}

/**
 * @param {object} user
 */
export function resolveStoreUserLogin(user) {
  const emailRaw = normalizeEmail(user?.email);
  const email = emailRaw && !PLACEHOLDER_EMAIL.test(emailRaw) ? emailRaw : '';
  const phone = coercePhoneDigits(user?.phone || user?.phone_digits);
  const telefone = phone.length >= 10 ? phone : '';
  const login = email || telefone || '';
  return { email, telefone, login, hasLogin: Boolean(login) };
}

/**
 * @param {string} role
 */
export function storeUserRoleLabel(role) {
  if (role === 'store_admin') return 'Admin — Gerente';
  if (role === 'store_attendant') return 'Comprador · Atendente';
  return 'Comprador';
}

/**
 * @param {object} row
 */
function mapStoreUserRow(row) {
  return {
    id: row.id,
    clientId: row.client_id,
    role: row.role,
    name: row.name || '',
    email: row.email || '',
    phone: row.phone_digits || '',
    active: Boolean(row.active),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function parseLogin(loginRaw) {
  const raw = String(loginRaw || '').trim();
  if (!raw) return { email: null, phone: null };
  if (raw.includes('@')) return { email: normalizeEmail(raw), phone: null };
  const phone = coercePhoneDigits(raw);
  return { email: null, phone: phone.length >= 10 ? phone : null };
}

/**
 * @param {string} loginRaw
 * @param {string} password
 */
export async function loginStoreUser(loginRaw, password) {
  const pw = String(password || '');
  if (!pw) return null;
  const login = parseLogin(loginRaw);
  if (!login.email && !login.phone) return null;

  const pool = getPool();
  const where = login.email ? 'lower(trim(su.email)) = $1' : 'su.phone_digits = $1';
  const value = login.email || login.phone;
  const { rows } = await pool.query(
    `SELECT su.id, su.client_id, su.role, su.name, su.email, su.phone_digits, su.password_hash, su.active,
            c.cnpj_digits
     FROM store_users su
     JOIN clients c ON c.id = su.client_id
     WHERE ${where}
       AND su.active = true
       AND c.active = true
     LIMIT 1`,
    [value]
  );
  const row = rows[0];
  if (!row) return null;
  const ok = await pwd.verifyPassword(pw, row.password_hash);
  if (!ok) return null;
  return {
    user: mapStoreUserRow(row),
    cnpj: row.cnpj_digits
  };
}

/**
 * @param {string} clientId
 */
export async function getActiveStoreAdminByClientId(clientId) {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT id, client_id, role, name, email, phone_digits, active, created_at, updated_at
     FROM store_users
     WHERE client_id = $1 AND role = 'store_admin' AND active = true
     LIMIT 1`,
    [clientId]
  );
  return rows[0] ? mapStoreUserRow(rows[0]) : null;
}

/**
 * @param {string} userId
 */
export async function getStoreUserById(userId) {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT id, client_id, role, name, email, phone_digits, active, created_at, updated_at
     FROM store_users WHERE id = $1 LIMIT 1`,
    [userId]
  );
  return rows[0] ? mapStoreUserRow(rows[0]) : null;
}

/**
 * Atualiza e-mail de login do próprio funcionário (atendente/gerente no app).
 * @param {string} userId
 * @param {string} clientId
 * @param {string|null|undefined} emailRaw
 */
export async function updateStoreUserLoginEmail(userId, clientId, emailRaw) {
  const email =
    emailRaw == null || String(emailRaw).trim() === '' ? null : normalizeEmail(emailRaw);
  if (email && !isValidEmail(email)) {
    throw Object.assign(new Error('E-mail inválido'), { statusCode: 400 });
  }

  const pool = getPool();
  const current = await getStoreUserById(userId);
  if (!current || current.clientId !== clientId || !current.active) {
    throw Object.assign(new Error('Usuário da loja não encontrado'), { statusCode: 404 });
  }
  if (!email && !current.phone) {
    throw Object.assign(new Error('Informe e-mail ou telefone para login'), { statusCode: 400 });
  }

  await assertStoreUserLoginUnique(pool, { email, excludeUserId: userId });

  const { rows } = await pool.query(
    `UPDATE store_users SET email = $3, updated_at = now()
     WHERE id = $1 AND client_id = $2
     RETURNING id, client_id, role, name, email, phone_digits, active, created_at, updated_at`,
    [userId, clientId, email]
  );
  if (!rows[0]) throw Object.assign(new Error('Usuário da loja não encontrado'), { statusCode: 404 });
  return mapStoreUserRow(rows[0]);
}

/**
 * @param {string} clientId
 */
export async function listStoreUsersByClient(clientId) {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT id, client_id, role, name, email, phone_digits, active, created_at, updated_at
     FROM store_users
     WHERE client_id = $1
     ORDER BY role DESC, name, created_at`,
    [clientId]
  );
  return rows.map(mapStoreUserRow);
}

/**
 * @param {string} actorClientId
 * @param {object} body
 */
export async function createStoreUser(actorClientId, body) {
  const role = body.role === 'store_admin' ? 'store_admin' : 'store_attendant';
  const name = String(body.name || '').trim();
  const email = body.email ? normalizeEmail(body.email) : null;
  const phoneParsed = parsePhoneField(body.phone);
  const password = String(body.password || '');
  if (!name) throw Object.assign(new Error('Nome obrigatório'), { statusCode: 400 });
  if (phoneParsed.invalid) {
    throw Object.assign(new Error('Telefone deve ter DDD + número'), { statusCode: 400 });
  }
  const phone = phoneParsed.digits && phoneParsed.digits.length >= 10 ? phoneParsed.digits : null;
  if (!email && !phone) throw Object.assign(new Error('Informe e-mail ou telefone'), { statusCode: 400 });
  if (password.length < 6) throw Object.assign(new Error('Senha deve ter no mínimo 6 caracteres'), { statusCode: 400 });
  const hash = await pwd.hashPassword(password);

  const pool = getPool();
  try {
    await assertStoreUserLoginUnique(pool, { email, phone });
    const { rows } = await pool.query(
      `INSERT INTO store_users (client_id, role, name, email, phone_digits, password_hash, password_copy_enc, active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, true)
       RETURNING id, client_id, role, name, email, phone_digits, active, created_at, updated_at`,
      [actorClientId, role, name, email, phone, hash, password ? encryptPasswordForCopy(password) : null]
    );
    return mapStoreUserRow(rows[0]);
  } catch (e) {
    throw mapPgStoreUserLoginError(e);
  }
}

/**
 * @param {string} actorClientId
 * @param {string} userId
 * @param {object} body
 */
export async function updateStoreUser(actorClientId, userId, body) {
  const nextRole =
    body.role === undefined ? null : body.role === 'store_admin' ? 'store_admin' : 'store_attendant';
  const nextName = body.name === undefined ? null : String(body.name || '').trim();
  const nextEmail = body.email === undefined ? null : normalizeEmail(body.email);
  const phoneParsed = parsePhoneField(body.phone, { skipIfUndefined: true });
  const active = body.active === undefined ? null : Boolean(body.active);
  if (phoneParsed.invalid) {
    throw Object.assign(new Error('Telefone deve ter DDD + número'), { statusCode: 400 });
  }
  const nextPhone = body.phone === undefined ? undefined : phoneParsed.digits;

  const pool = getPool();
  const current = await getStoreUserById(userId);
  if (!current || current.clientId !== actorClientId) {
    throw Object.assign(new Error('Usuário da loja não encontrado'), { statusCode: 404 });
  }

  const mergedEmail = body.email === undefined ? current.email || null : nextEmail;
  const mergedPhone = body.phone === undefined ? current.phone || null : nextPhone;
  const mergedActive = body.active === undefined ? current.active : Boolean(active);

  if (mergedActive) {
    if (!mergedEmail && !mergedPhone) {
      throw Object.assign(new Error('Informe e-mail ou telefone para login'), { statusCode: 400 });
    }
    await assertStoreUserLoginUnique(pool, {
      email: mergedEmail,
      phone: mergedPhone,
      excludeUserId: userId
    });
  }

  try {
    const { rows } = await pool.query(
      `UPDATE store_users
       SET role = COALESCE($3, role),
           name = COALESCE($4, name),
           email = COALESCE($5, email),
           phone_digits = COALESCE($6, phone_digits),
           active = COALESCE($7, active),
           updated_at = now()
       WHERE id = $1 AND client_id = $2
       RETURNING id, client_id, role, name, email, phone_digits, active, created_at, updated_at`,
      [userId, actorClientId, nextRole, nextName, nextEmail, nextPhone, active]
    );
    if (!rows[0]) throw Object.assign(new Error('Usuário da loja não encontrado'), { statusCode: 404 });
    return mapStoreUserRow(rows[0]);
  } catch (e) {
    throw mapPgStoreUserLoginError(e);
  }
}

/**
 * @param {string} actorClientId
 * @param {string} userId
 * @param {string} newPassword
 */
export async function resetStoreUserPassword(actorClientId, userId, newPassword) {
  const plain = String(newPassword || '');
  if (plain.length < 6) throw Object.assign(new Error('Senha deve ter no mínimo 6 caracteres'), { statusCode: 400 });
  const hash = await pwd.hashPassword(plain);
  const pool = getPool();
  const { rowCount } = await pool.query(
    `UPDATE store_users
     SET password_hash = $3, updated_at = now()
     WHERE id = $1 AND client_id = $2`,
    [userId, actorClientId, hash]
  );
  if (!rowCount) throw Object.assign(new Error('Usuário da loja não encontrado'), { statusCode: 404 });
  await storeUserPasswordCopyEnc(userId, plain);
  return { ok: true };
}

/**
 * @param {string} refCodigo
 */
export async function listStoreUsersForAdminByRefCodigo(refCodigo) {
  const codigo = String(refCodigo || '').trim();
  if (!codigo) return [];

  const pool = getPool();
  const { rows: clientRows } = await pool.query(
    `SELECT id FROM clients WHERE ref_codigo = $1 AND active = true LIMIT 1`,
    [codigo]
  );
  const clientId = clientRows[0]?.id;
  if (!clientId) return [];

  const { rows } = await pool.query(
    `SELECT su.id, su.client_id, su.role, su.name, su.email, su.phone_digits, su.active,
            su.password_hash, su.password_copy_enc, su.created_at, su.updated_at,
            cl.password_copy_enc AS client_password_copy_enc
     FROM store_users su
     JOIN clients cl ON cl.id = su.client_id
     WHERE su.client_id = $1
     ORDER BY CASE WHEN su.role = 'store_admin' THEN 0 ELSE 1 END, su.name, su.created_at`,
    [clientId]
  );

  return rows.map((row) => {
    const user = mapStoreUserRow(row);
    const login = resolveStoreUserLogin(user);
    const hasVault = Boolean(row.password_copy_enc);
    const gerenteFallback = row.role === 'store_admin' && Boolean(row.client_password_copy_enc);
    return {
      ...user,
      roleLabel: storeUserRoleLabel(user.role),
      login: login.login,
      loginEmail: login.email,
      loginPhone: login.telefone,
      hasLogin: login.hasLogin,
      canCopyPassword: hasVault || gerenteFallback,
      temVaultSenha: hasVault || gerenteFallback
    };
  });
}

/**
 * @param {string} userId
 * @param {string} currentPassword
 * @param {string} newPassword
 */
export async function changeOwnStorePassword(userId, currentPassword, newPassword) {
  const plain = String(newPassword || '');
  if (plain.length < 6) throw Object.assign(new Error('Senha deve ter no mínimo 6 caracteres'), { statusCode: 400 });
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT su.password_hash, su.role, su.client_id, cl.ref_codigo
     FROM store_users su
     JOIN clients cl ON cl.id = su.client_id
     WHERE su.id = $1 AND su.active = true LIMIT 1`,
    [userId]
  );
  const row = rows[0];
  if (!row) throw Object.assign(new Error('Usuário não encontrado'), { statusCode: 404 });
  const ok = await pwd.verifyPassword(String(currentPassword || ''), row.password_hash);
  if (!ok) throw Object.assign(new Error('Senha atual incorreta'), { statusCode: 401 });
  const hash = await pwd.hashPassword(plain);
  await pool.query(
    `UPDATE store_users SET password_hash = $2, password_copy_enc = $3, updated_at = now() WHERE id = $1`,
    [userId, hash, plain ? encryptPasswordForCopy(plain) : null]
  );
  await storeUserPasswordCopyEnc(userId, plain);
  if (row.role === 'store_admin' && row.ref_codigo) {
    await pool.query(
      `UPDATE clients SET password_hash = $2, password_updated_at = now() WHERE id = $1`,
      [row.client_id, hash]
    );
    await storePasswordCopyEnc(row.ref_codigo, plain);
  }
  return { ok: true };
}

/**
 * Remove logins duplicados (telefone/e-mail) em store_users e telefones principais repetidos em ref.
 * Mantém um dono por valor: prioriza gerente cuja loja já tem o telefone na planilha.
 * @param {import('pg').Pool|import('pg').PoolClient} [db]
 */
export async function repairDuplicateStoreLogins(db) {
  const pool = db || getPool();
  const client = db ? null : await pool.connect();
  const q = client || pool;
  const ownTx = Boolean(client);

  /** @type {{ storePhonesCleared: number, storeEmailsCleared: number, refPhonesRemoved: number }} */
  const stats = { storePhonesCleared: 0, storeEmailsCleared: 0, refPhonesRemoved: 0 };

  try {
    if (ownTx) await client.query('BEGIN');

    const phoneRes = await q.query(
      `WITH ranked AS (
         SELECT su.id,
           ROW_NUMBER() OVER (
             PARTITION BY su.phone_digits
             ORDER BY
               CASE WHEN su.role = 'store_admin' THEN 0 ELSE 1 END,
               CASE WHEN EXISTS (
                 SELECT 1 FROM ref_cliente_telefones t
                 JOIN clients cl2 ON cl2.ref_codigo = t.cliente_codigo
                 WHERE cl2.id = su.client_id
                   AND t.tipo = 'principal'
                   AND t.telefone_digits = su.phone_digits
               ) THEN 0 ELSE 1 END,
               su.created_at ASC
           ) AS rn
         FROM store_users su
         WHERE su.active = true
           AND su.phone_digits IS NOT NULL
           AND length(su.phone_digits) >= 10
       )
       UPDATE store_users su
       SET phone_digits = NULL, updated_at = now()
       FROM ranked r
       WHERE su.id = r.id AND r.rn > 1
       RETURNING su.id`
    );
    stats.storePhonesCleared = phoneRes.rowCount || 0;

    const emailRes = await q.query(
      `WITH ranked AS (
         SELECT su.id,
           ROW_NUMBER() OVER (
             PARTITION BY lower(trim(su.email))
             ORDER BY
               CASE WHEN su.role = 'store_admin' THEN 0 ELSE 1 END,
               CASE WHEN EXISTS (
                 SELECT 1 FROM ref_clientes rc
                 JOIN clients cl2 ON cl2.ref_codigo = rc.codigo
                 WHERE cl2.id = su.client_id
                   AND lower(trim(rc.email)) = lower(trim(su.email))
               ) THEN 0 ELSE 1 END,
               su.created_at ASC
           ) AS rn
         FROM store_users su
         WHERE su.active = true
           AND su.email IS NOT NULL
           AND trim(su.email) <> ''
           AND su.email !~* '^loja_[0-9]+@atacado\\.local$'
       )
       UPDATE store_users su
       SET email = NULL, updated_at = now()
       FROM ranked r
       WHERE su.id = r.id AND r.rn > 1
       RETURNING su.id`
    );
    stats.storeEmailsCleared = emailRes.rowCount || 0;

    const refPhoneRes = await q.query(
      `WITH ranked AS (
         SELECT t.id,
           ROW_NUMBER() OVER (
             PARTITION BY t.telefone_digits
             ORDER BY
               CASE WHEN EXISTS (
                 SELECT 1 FROM store_users su
                 JOIN clients cl ON cl.id = su.client_id
                 WHERE cl.ref_codigo = t.cliente_codigo
                   AND su.role = 'store_admin'
                   AND su.active
                   AND su.phone_digits = t.telefone_digits
               ) THEN 0 ELSE 1 END,
               t.cliente_codigo
           ) AS rn
         FROM ref_cliente_telefones t
         WHERE length(t.telefone_digits) >= 10
       )
       DELETE FROM ref_cliente_telefones t
       USING ranked r
       WHERE t.id = r.id AND r.rn > 1
       RETURNING t.id`
    );
    stats.refPhonesRemoved = refPhoneRes.rowCount || 0;

    if (ownTx) await client.query('COMMIT');
    return stats;
  } catch (e) {
    if (ownTx) await client.query('ROLLBACK');
    throw e;
  } finally {
    if (ownTx && client) client.release();
  }
}
