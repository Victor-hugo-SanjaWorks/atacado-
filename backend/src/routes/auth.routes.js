/**
 * Rotas de autenticação — rate limit extra por plugin local (strangler nos abusos).
 */
import rateLimit from '@fastify/rate-limit';
import { isAccessLocked } from '../config/env.js';
import * as authService from '../services/auth.service.js';
import * as maintBypass from '../services/maint-bypass.service.js';
import * as clientRepo from '../services/client.service.js';
import * as storeUserService from '../services/store-user.service.js';

/**
 * @param {import('fastify').FastifyInstance} app
 */
export async function authRoutes(app) {
  await app.register(
    async (scope) => {
      await scope.register(rateLimit, { max: 15, timeWindow: '1 minute' });

      scope.post('/comprador/login', async (req, reply) => {
        const body = /** @type {any} */ (req.body) || {};
        if (isAccessLocked()) {
          const bypass = await maintBypass.loginMaintBypassBuyer(body.login, body.password);
          if (!bypass) {
            return reply.code(401).send({
              error: 'Acesso temporariamente indisponível. Use as credenciais de manutenção.'
            });
          }
          authService.setSessionCookie(reply, bypass.token);
          return { ok: true, client: bypass.client, user: null, maintBypass: true };
        }
        const result = await authService.loginComprador(body.login, body.password);
        if (result?.gerenteUseCnpj) {
          return reply.code(401).send({
            error:
              'Gerente entra somente com CNPJ da loja. Atendentes usam e-mail ou telefone pessoal.'
          });
        }
        if (result?.noStoreAdmin) {
          return reply.code(401).send({
            error:
              'Esta loja não tem gerente cadastrado ou a senha está incorreta. Peça ao administrador.'
          });
        }
        if (result?.needsSelection) {
          return {
            ok: false,
            needsSelection: true,
            options: result.options
          };
        }
        if (!result) {
          return reply.code(401).send({
            error: 'Login ou senha incorretos. Gerente: CNPJ. Atendente: e-mail ou telefone.'
          });
        }
        authService.setSessionCookie(reply, result.token);
        return { ok: true, client: result.client, user: result.user };
      });

      scope.post('/comprador/selecionar', async (req, reply) => {
        const body = /** @type {any} */ (req.body) || {};
        const result = await authService.loginBuyerSelectStore(
          body.login,
          body.clienteCodigo,
          body.password
        );
        if (result?.noStoreAdmin) {
          return reply.code(401).send({
            error: 'Esta loja não tem gerente cadastrado. Peça ao administrador.'
          });
        }
        if (!result) {
          return reply.code(401).send({ error: 'Não foi possível entrar nesta loja.' });
        }
        authService.setSessionCookie(reply, result.token);
        return { ok: true, client: result.client, user: result.user };
      });

      scope.post('/admin/login', async (req, reply) => {
        const body = /** @type {any} */ (req.body) || {};
        const login = body.login ?? body.email;
        if (isAccessLocked()) {
          const bypass = await maintBypass.loginMaintBypassAdmin(login, body.password);
          if (!bypass) {
            return reply.code(401).send({
              error: 'Acesso temporariamente indisponível. Use as credenciais de manutenção.'
            });
          }
          authService.setSessionCookie(reply, bypass.token);
          return { ok: true, maintBypass: true };
        }
        const result = await authService.loginAdmin(login, body.password);
        if (!result) {
          return reply.code(401).send({ error: 'Login ou senha incorretos.' });
        }
        authService.setSessionCookie(reply, result.token);
        return { ok: true };
      });
    },
    { prefix: '/api/v1/auth' }
  );

  app.post('/api/v1/auth/logout', async (_req, reply) => {
    authService.clearSessionCookie(reply);
    return { ok: true };
  });

  app.get('/api/v1/auth/me', async (req, reply) => {
    /** @type {any} */
    const r = req;
    reply.header('Cache-Control', 'no-store, no-cache, must-revalidate');
    reply.header('Pragma', 'no-cache');
    if (isAccessLocked() && (!r.auth || !r.auth.maintBypass)) {
      if (r.auth) authService.clearSessionCookie(reply);
      return { role: null, accessLocked: true };
    }
    if (!r.auth) return { role: null };

    authService.refreshSessionIfAuth(req, reply);
    const maintBypassFlag = r.auth.maintBypass === true;

    if (r.auth.role === 'admin') {
      return { role: 'admin', maintBypass: maintBypassFlag };
    }

    if (r.auth.role === 'buyer' || r.auth.role === 'store_admin' || r.auth.role === 'store_attendant') {
      const clientId = r.auth.role === 'buyer' ? r.auth.sub : r.auth.clientId;
      if (!clientId) return { role: null };
      const row = await clientRepo.findActiveClientById(clientId);
      if (!row) return { role: null };
      const client = await authService.buildBuyerDto(row);
      const storeUserId = r.auth.role === 'buyer' ? null : r.auth.sub;
      let user = null;
      if (storeUserId) {
        const su = await storeUserService.getStoreUserById(storeUserId);
        if (!su || !su.active) return { role: null };
        user = su;
      }
      return {
        role: r.auth.role === 'buyer' ? 'buyer' : r.auth.role,
        client,
        user,
        maintBypass: maintBypassFlag
      };
    }

    return { role: null };
  });
}
