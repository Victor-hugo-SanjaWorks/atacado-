/**
 * Healthcheck — load balancers e k8s usam isso; mantenha ultra leve.
 */
/**
 * @param {import('fastify').FastifyInstance} app
 */
export async function healthRoutes(app) {
  app.get('/healthz', async () => ({ ok: true, ts: new Date().toISOString() }));
}
