/**
 * Bloqueio global de acesso (manutenção) — ative com ACCESS_LOCKED=1 no ambiente.
 */
import { getEnv, isAccessLocked } from '../config/env.js';

const ALLOWED_EXACT = new Set(['/healthz']);
const ALLOWED_PREFIX = '/api/v1/public/';

/**
 * @param {import('fastify').FastifyRequest} req
 * @param {import('fastify').FastifyReply} reply
 */
export async function enforceAccessLock(req, reply) {
  if (!isAccessLocked()) return;

  /** @type {any} */
  const r = req;
  if (r.auth?.maintBypass) return;

  const path = req.url.split('?')[0];
  if (ALLOWED_EXACT.has(path)) return;
  if (path.startsWith(ALLOWED_PREFIX)) return;

  const authPaths = new Set([
    '/api/v1/auth/comprador/login',
    '/api/v1/auth/admin/login',
    '/api/v1/auth/logout',
    '/api/v1/auth/me'
  ]);
  if (authPaths.has(path)) return;

  const { ACCESS_LOCK_MESSAGE } = getEnv();
  await reply.code(503).send({
    error: ACCESS_LOCK_MESSAGE,
    code: 'ACCESS_LOCKED'
  });
  return true;
}
