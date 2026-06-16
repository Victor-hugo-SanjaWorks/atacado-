/**
 * Alteração de senhas — admin (própria conta) e lojas (compradores).
 */
import { getPool } from '../db/pool.js';
import * as pwd from '../utils/password.util.js';
import * as refRepo from './reference.service.js';
import { encryptPasswordForCopy, storePasswordCopyEnc, storeUserPasswordCopyEnc } from '../utils/credential-vault.util.js';
import { mapPgStoreUserLoginError } from './store-user.service.js';

const MIN_LEN = 6;
const MAX_LEN = 72;

/**
 * @param {string} plain
 */
function assertPasswordPolicy(plain) {
  const s = String(plain || '');
  if (s.length < MIN_LEN) {
    throw Object.assign(new Error(`Senha deve ter no mínimo ${MIN_LEN} caracteres`), { statusCode: 400 });
  }
  if (s.length > MAX_LEN) {
    throw Object.assign(new Error(`Senha deve ter no máximo ${MAX_LEN} caracteres`), { statusCode: 400 });
  }
}

/**
 * @param {string} adminId
 * @param {string} currentPassword
 * @param {string} newPassword
 */
export async function changeAdminPassword(adminId, currentPassword, newPassword) {
  assertPasswordPolicy(newPassword);
  const pool = getPool();
  const { rows } = await pool.query('SELECT password_hash FROM admin_users WHERE id = $1', [adminId]);
  const row = rows[0];
  if (!row) {
    throw Object.assign(new Error('Administrador não encontrado'), { statusCode: 404 });
  }
  const ok = await pwd.verifyPassword(currentPassword, row.password_hash);
  if (!ok) {
    throw Object.assign(new Error('Senha atual incorreta'), { statusCode: 401 });
  }
  const hash = await pwd.hashPassword(newPassword);
  await pool.query('UPDATE admin_users SET password_hash = $2 WHERE id = $1', [adminId, hash]);
  return { ok: true };
}

/**
 * @param {string} refCodigo
 * @param {string|null|undefined} newPassword vazio = remove senha
 */
export async function setClientPasswordByRefCodigo(refCodigo, newPassword) {
  const codigo = String(refCodigo || '').trim();
  if (!codigo) {
    throw Object.assign(new Error('Código da loja obrigatório'), { statusCode: 400 });
  }

  const ref = await refRepo.getRefCliente(codigo);
  if (!ref) {
    throw Object.assign(new Error('Loja não encontrada no cadastro'), { statusCode: 404 });
  }

  await refRepo.ensureClientRowForAuth(codigo);
  const pool = getPool();

  const plain = String(newPassword || '').trim();
  if (!plain) {
    await pool.query(
      `UPDATE clients SET password_hash = NULL, password_updated_at = NULL, password_copy_enc = NULL WHERE ref_codigo = $1`,
      [codigo]
    );
    await pool.query(
      `UPDATE store_users su
       SET active = false, updated_at = now()
       WHERE su.client_id IN (SELECT id FROM clients WHERE ref_codigo = $1)`,
      [codigo]
    );
    return { ok: true, codigo, temSenha: false };
  }

  assertPasswordPolicy(plain);
  const hash = await pwd.hashPassword(plain);
  await pool.query(
    `UPDATE clients SET password_hash = $2, password_updated_at = now() WHERE ref_codigo = $1`,
    [codigo, hash]
  );
  await storePasswordCopyEnc(codigo, plain);
  const enc = encryptPasswordForCopy(plain);
  await pool.query(
    `UPDATE store_users su
     SET password_hash = $2, password_copy_enc = $3, active = true, updated_at = now()
     WHERE su.client_id IN (SELECT id FROM clients WHERE ref_codigo = $1)`,
    [codigo, hash, enc]
  );
  const { rows: suRows } = await pool.query(
    `SELECT id FROM store_users WHERE client_id IN (SELECT id FROM clients WHERE ref_codigo = $1)`,
    [codigo]
  );
  for (const su of suRows) {
    await storeUserPasswordCopyEnc(su.id, plain);
  }
  try {
    await refRepo.assertGerenteRefLoginAvailable(codigo);
    await pool.query(
      `INSERT INTO store_users (client_id, role, name, email, phone_digits, password_hash, active)
       SELECT cl.id, 'store_admin',
              COALESCE(NULLIF(trim(rc.fantasia), ''), NULLIF(trim(rc.razao_social), ''), 'Admin da loja'),
              COALESCE(NULLIF(lower(trim(rc.email)), ''), CONCAT('loja_', rc.codigo, '@atacado.local')),
              (SELECT t.telefone_digits FROM ref_cliente_telefones t WHERE t.cliente_codigo = rc.codigo ORDER BY CASE WHEN t.tipo='principal' THEN 0 ELSE 1 END, t.id LIMIT 1),
              $2, true
       FROM clients cl
       LEFT JOIN ref_clientes rc ON rc.codigo = cl.ref_codigo
       WHERE cl.ref_codigo = $1
         AND NOT EXISTS (
           SELECT 1 FROM store_users su
           WHERE su.client_id = cl.id
             AND su.role = 'store_admin'
         )`,
      [codigo, hash]
    );
  } catch (e) {
    throw mapPgStoreUserLoginError(e);
  }
  return { ok: true, codigo, temSenha: true };
}

/**
 * Comprador logado altera a própria senha.
 * @param {string} clientId
 * @param {string} currentPassword
 * @param {string} newPassword
 */
export async function changeBuyerPassword(clientId, currentPassword, newPassword) {
  assertPasswordPolicy(newPassword);
  const pool = getPool();
  const { rows } = await pool.query(
    'SELECT password_hash, ref_codigo FROM clients WHERE id = $1 AND active = true',
    [clientId]
  );
  const row = rows[0];
  if (!row) {
    throw Object.assign(new Error('Sessão inválida'), { statusCode: 401 });
  }
  if (!row.password_hash) {
    throw Object.assign(new Error('Sua loja ainda não tem senha. Peça ao administrador.'), { statusCode: 400 });
  }
  const ok = await pwd.verifyPassword(currentPassword, row.password_hash);
  if (!ok) {
    throw Object.assign(new Error('Senha atual incorreta'), { statusCode: 401 });
  }
  const hash = await pwd.hashPassword(newPassword);
  await pool.query(
    `UPDATE clients SET password_hash = $2, password_updated_at = now() WHERE id = $1`,
    [clientId, hash]
  );
  const enc = encryptPasswordForCopy(newPassword);
  await pool.query(
    `UPDATE store_users SET password_hash = $2, password_copy_enc = $3, active = true, updated_at = now() WHERE client_id = $1`,
    [clientId, hash, enc]
  );
  const { rows: suRows } = await pool.query(`SELECT id FROM store_users WHERE client_id = $1`, [clientId]);
  for (const su of suRows) {
    await storeUserPasswordCopyEnc(su.id, newPassword);
  }
  if (row.ref_codigo) {
    await storePasswordCopyEnc(row.ref_codigo, newPassword);
  }
  return { ok: true };
}
