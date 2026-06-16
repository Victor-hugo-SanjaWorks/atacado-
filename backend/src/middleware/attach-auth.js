/**
 * Anexa `req.auth` a partir do cookie JWT (falha silenciosa = usuário anônimo).
 * Não consulta banco aqui — hot path leve para latência baixa.
 */
import { COOKIE_NAME, verifySessionToken } from '../utils/jwt.util.js';

/**
 * @param {import('fastify').FastifyRequest} req
 */
export function attachAuth(req) {
  /** @type {any} */
  const r = req;
  r.auth = null;
  const token = req.cookies?.[COOKIE_NAME];
  if (!token || typeof token !== 'string') return;
  try {
    r.auth = verifySessionToken(token);
  } catch {
    r.auth = null;
  }
}

/**
 * Guard inline (evita preHandler encapsulado que travava no Fastify 5).
 * @param {import('fastify').FastifyRequest} req
 * @param {import('fastify').FastifyReply} reply
 * @returns {boolean} false se já respondeu 401
 */
export function assertBuyer(req, reply) {
  /** @type {any} */
  const r = req;
  const role = r.auth?.role;
  if (!r.auth || (role !== 'buyer' && role !== 'store_admin' && role !== 'store_attendant')) {
    reply.code(401).send({ error: 'Sessao comprador necessaria' });
    return false;
  }
  return true;
}

/**
 * @param {import('fastify').FastifyRequest} req
 * @param {import('fastify').FastifyReply} reply
 * @returns {boolean}
 */
export function assertAdmin(req, reply) {
  /** @type {any} */
  const r = req;
  if (!r.auth || r.auth.role !== 'admin') {
    reply.code(401).send({ error: 'Sessao admin necessaria' });
    return false;
  }
  return true;
}
