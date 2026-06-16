/**
 * Rotas públicas — status do app sem autenticação (ex.: tela de manutenção no front).
 */
import { getEnv } from '../config/env.js';
import { hasAnyMaintBypassConfig } from '../services/maint-bypass.service.js';

/**
 * @param {import('fastify').FastifyInstance} app
 */
export async function publicRoutes(app) {
  app.get('/api/v1/public/app-status', async () => {
    const { ACCESS_LOCKED, ACCESS_LOCK_MESSAGE } = getEnv();
    return {
      accessLocked: ACCESS_LOCKED,
      message: ACCESS_LOCKED ? ACCESS_LOCK_MESSAGE : null,
      maintBypassEnabled: ACCESS_LOCKED && hasAnyMaintBypassConfig()
    };
  });
}
