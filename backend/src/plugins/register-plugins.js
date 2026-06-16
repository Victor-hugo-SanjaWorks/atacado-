/**
 * Registro central de plugins Fastify.
 * Ordem importa: cookie antes de rotas que leem cookies; CORS com credentials para SPA.
 */
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { getEnv } from '../config/env.js';
import { attachAuth } from '../middleware/attach-auth.js';
import { enforceAccessLock } from '../middleware/access-lock.js';

/**
 * @param {import('fastify').FastifyInstance} app
 */
export async function registerPlugins(app) {
  const { FRONTEND_ORIGIN, NODE_ENV } = getEnv();

  await app.register(helmet, {
    // Em dev o Vite injeta scripts inline — relaxar CSP evita ruído.
    contentSecurityPolicy: NODE_ENV === 'production' ? undefined : false
  });

  const corsOrigins = FRONTEND_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean);
  await app.register(cors, {
    origin: corsOrigins.length <= 1 ? corsOrigins[0] || FRONTEND_ORIGIN : corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
  });

  // Cookie parser (JWT fica no valor; não precisamos assinar o cookie em si).
  await app.register(cookie);

  await app.register(rateLimit, {
    max: 400,
    timeWindow: '1 minute'
  });

  app.addHook('onRequest', async (req, reply) => {
    attachAuth(req);
    const blocked = await enforceAccessLock(req, reply);
    if (blocked) return;
  });
}
