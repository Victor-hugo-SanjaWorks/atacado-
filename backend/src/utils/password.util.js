/**
 * Senhas com bcrypt (custo 10 = bom equilíbrio CPU/segurança em 2025 para admin).
 * — Nunca logue a senha em claro.
 */
import bcrypt from 'bcryptjs';

const ROUNDS = 10;

/**
 * @param {string} plain
 * @returns {Promise<string>}
 */
export async function hashPassword(plain) {
  return bcrypt.hash(plain, ROUNDS);
}

/**
 * @param {string} plain
 * @param {string} hash
 * @returns {Promise<boolean>}
 */
export async function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}
