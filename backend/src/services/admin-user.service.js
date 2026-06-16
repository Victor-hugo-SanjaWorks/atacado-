/**
 * Gestão de admins globais.
 */
import { getPool } from '../db/pool.js';
import * as pwd from '../utils/password.util.js';
import { normalizeEmail } from '../utils/email.util.js';

function mapAdmin(row) {
  return {
    id: row.id,
    email: row.email,
    name: row.name || '',
    active: Boolean(row.active),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function listAdminUsers() {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT id, email, name, active, created_at, updated_at
     FROM admin_users
     ORDER BY active DESC, email`
  );
  return rows.map(mapAdmin);
}

export async function createAdminUser(body) {
  const email = normalizeEmail(body.email);
  const name = String(body.name || '').trim();
  const password = String(body.password || '');
  if (!email) throw Object.assign(new Error('E-mail obrigatório'), { statusCode: 400 });
  if (password.length < 6) throw Object.assign(new Error('Senha deve ter no mínimo 6 caracteres'), { statusCode: 400 });
  const hash = await pwd.hashPassword(password);
  const pool = getPool();
  const { rows } = await pool.query(
    `INSERT INTO admin_users (email, name, password_hash, active)
     VALUES ($1, $2, $3, true)
     RETURNING id, email, name, active, created_at, updated_at`,
    [email, name, hash]
  );
  return mapAdmin(rows[0]);
}

export async function updateAdminUser(id, body) {
  const name = body.name === undefined ? null : String(body.name || '').trim();
  const active = body.active === undefined ? null : Boolean(body.active);
  const pool = getPool();
  const { rows } = await pool.query(
    `UPDATE admin_users
     SET name = COALESCE($2, name),
         active = COALESCE($3, active),
         updated_at = now()
     WHERE id = $1
     RETURNING id, email, name, active, created_at, updated_at`,
    [id, name, active]
  );
  if (!rows[0]) throw Object.assign(new Error('Admin não encontrado'), { statusCode: 404 });
  return mapAdmin(rows[0]);
}

export async function resetAdminPassword(id, newPassword) {
  const plain = String(newPassword || '');
  if (plain.length < 6) throw Object.assign(new Error('Senha deve ter no mínimo 6 caracteres'), { statusCode: 400 });
  const hash = await pwd.hashPassword(plain);
  const pool = getPool();
  const { rowCount } = await pool.query(`UPDATE admin_users SET password_hash = $2, updated_at = now() WHERE id = $1`, [
    id,
    hash
  ]);
  if (!rowCount) throw Object.assign(new Error('Admin não encontrado'), { statusCode: 404 });
  return { ok: true };
}
