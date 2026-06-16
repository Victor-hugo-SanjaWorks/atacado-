/**
 * Monta a aplicação Fastify (sem listen) — útil para testes e para manter server.js fino.
 */
import Fastify from 'fastify';
import { registerPlugins } from './plugins/register-plugins.js';
import { healthRoutes } from './routes/health.routes.js';
import { publicRoutes } from './routes/public.routes.js';
import { authRoutes } from './routes/auth.routes.js';
import { buyerRoutes } from './routes/buyer.routes.js';
import { adminRoutes } from './routes/admin.routes.js';
import { adminReferenceRoutes } from './routes/admin.reference.routes.js';
import { exportRoutes } from './routes/exports.routes.js';
import { cleanupExpiredExports } from './services/export-file.service.js';

import { logError } from './utils/logger.util.js';

/**
 * @returns {Promise<import('fastify').FastifyInstance>}
 */
export async function buildApp() {
  // Atrás de Nginx/Caddy: X-Forwarded-* confiável para cookies Secure e logs de IP.
  const trustProxy = process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true';

  const app = Fastify({
    logger: false,
    trustProxy,
    // Limite de body modesto = menos alocação e ataque de payload gigante.
    bodyLimit: 256 * 1024
  });

  await registerPlugins(app);
  await healthRoutes(app);
  await publicRoutes(app);
  await authRoutes(app);
  await buyerRoutes(app);
  await adminRoutes(app);
  await adminReferenceRoutes(app);
  await exportRoutes(app);

  await cleanupExpiredExports();

  app.setErrorHandler((error, request, reply) => {
    logError('Erro na requisição', {
      method: request.method,
      url: request.url,
      message: error?.message,
      stack: error?.stack
    });
    const statusCode =
      typeof error?.statusCode === 'number' && error.statusCode >= 400 && error.statusCode < 600
        ? error.statusCode
        : 500;
    const message =
      statusCode >= 500
        ? 'Erro interno ao processar a solicitação. Tente novamente ou contate o administrador.'
        : String(error?.message || 'Não foi possível concluir a operação.');
    if (!reply.sent) {
      reply.code(statusCode).send({ error: message });
    }
  });

  return app;
}
