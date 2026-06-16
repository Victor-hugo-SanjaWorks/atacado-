/**
 * Criptografia reversível só para cópia de credenciais pelo admin (não substitui bcrypt).
 */
import crypto from 'node:crypto';
import { getPool } from '../db/pool.js';
import { getEnv } from '../config/env.js';

const ALGO = 'aes-256-gcm';
const IV_LEN = 12;

function vaultKey() {
  const { JWT_SECRET } = getEnv();
  return crypto.createHash('sha256').update(`atacado-cred-vault:${JWT_SECRET}`).digest();
}

/**
 * @param {string} plain
 * @returns {string} base64 payload iv:tag:cipher
 */
export function encryptPasswordForCopy(plain) {
  const iv = crypto.randomBytes(IV_LEN);
  const key = vaultKey();
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString('base64');
}

/**
 * @param {string|null|undefined} payload
 * @returns {string|null}
 */
export function decryptPasswordForCopy(payload) {
  if (!payload) return null;
  try {
    const buf = Buffer.from(payload, 'base64');
    const iv = buf.subarray(0, IV_LEN);
    const tag = buf.subarray(IV_LEN, IV_LEN + 16);
    const data = buf.subarray(IV_LEN + 16);
    const key = vaultKey();
    const decipher = crypto.createDecipheriv(ALGO, key, iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    return plain || null;
  } catch {
    return null;
  }
}

/**
 * @param {string} refCodigo
 * @param {string|null} plain null = limpar
 */
export async function storePasswordCopyEnc(refCodigo, plain) {
  const codigo = String(refCodigo || '').trim();
  if (!codigo) return;
  const pool = getPool();
  const enc = plain ? encryptPasswordForCopy(plain) : null;
  await pool.query(`UPDATE clients SET password_copy_enc = $2 WHERE ref_codigo = $1`, [codigo, enc]);
}

/**
 * @param {string} storeUserId
 * @param {string|null} plain null = limpar
 */
export async function storeUserPasswordCopyEnc(storeUserId, plain) {
  const id = String(storeUserId || '').trim();
  if (!id) return;
  const pool = getPool();
  const enc = plain ? encryptPasswordForCopy(plain) : null;
  await pool.query(`UPDATE store_users SET password_copy_enc = $2 WHERE id = $1`, [id, enc]);
}
