/**
 * Rotas administrativas — visão de pedidos.
 */
import { assertAdmin } from '../middleware/attach-auth.js';
import * as orderService from '../services/order.service.js';
import * as orderAnalytics from '../services/order-analytics.service.js';
import * as passwordAdmin from '../services/password-admin.service.js';
import * as credentialCopy from '../services/credential-copy.service.js';
import * as storeUserService from '../services/store-user.service.js';
import * as refRepo from '../services/reference.service.js';
import * as adminUserService from '../services/admin-user.service.js';
import * as orderAttachmentService from '../services/order-attachment.service.js';

/**
 * @param {import('fastify').FastifyInstance} app
 */
export async function adminRoutes(app) {
  await app.register(
    async (scope) => {
      scope.get('/orders/analytics', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const q = /** @type {any} */ (req.query);
        return orderAnalytics.getStoreOrderAnalytics({
          dateFrom: q.dateFrom || null,
          dateTo: q.dateTo || null
        });
      });

      scope.get('/orders', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const q = /** @type {any} */ (req.query);
        const orders = await orderService.listRecentOrders({
          limit: q.limit ? Number(q.limit) : 200,
          dateFrom: q.dateFrom || null,
          dateTo: q.dateTo || null,
          refCodigo: q.refCodigo || q.loja || null,
          cnpj: q.cnpj || null,
          minTotal: q.minTotal != null && q.minTotal !== '' ? Number(q.minTotal) : null,
          maxTotal: q.maxTotal != null && q.maxTotal !== '' ? Number(q.maxTotal) : null,
          includeArchived: q.includeArchived === '1' || q.includeArchived === 'true'
        });
        return { orders };
      });

      scope.patch('/orders/:orderId/archive', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const orderId = String(/** @type {any} */ (req.params).orderId || '');
        const body = /** @type {any} */ (req.body) || {};
        try {
          await orderService.archiveOrder(orderId, body.comment || body.comentario || '');
          return { ok: true };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.delete('/orders/:orderId', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const orderId = String(/** @type {any} */ (req.params).orderId || '');
        try {
          await orderService.deleteOrder(orderId);
          return { ok: true };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.get('/orders/:orderId', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const orderId = String(/** @type {any} */ (req.params).orderId || '');
        const order = await orderService.getOrderById(orderId);
        if (!order) return reply.code(404).send({ error: 'Pedido nao encontrado' });
        return { order };
      });

      scope.get('/orders/:orderId/attachments/:attachmentId', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const orderId = String(/** @type {any} */ (req.params).orderId || '');
        const attachmentId = String(/** @type {any} */ (req.params).attachmentId || '');
        const file = await orderAttachmentService.readAttachmentBuffer(attachmentId);
        if (!file || file.meta.orderId !== orderId) {
          return reply.code(404).send({ error: 'Anexo nao encontrado' });
        }
        return reply
          .header('Content-Type', file.meta.mimeType || 'application/octet-stream')
          .header('Content-Disposition', `inline; filename="${file.meta.fileName}"`)
          .send(file.buf);
      });

      scope.patch('/me/password', async (req, reply) => {
        /** @type {any} */
        const r = req;
        if (!assertAdmin(req, reply)) return;
        const body = /** @type {any} */ (req.body) || {};
        try {
          await passwordAdmin.changeAdminPassword(r.auth.sub, body.currentPassword, body.newPassword);
          return { ok: true };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.patch('/lojas/:codigo/senha', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const codigo = /** @type {any} */ (req.params).codigo;
        const body = /** @type {any} */ (req.body) || {};
        try {
          const result = await passwordAdmin.setClientPasswordByRefCodigo(codigo, body.newPassword);
          return result;
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.get('/lojas/:codigo/acesso', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const codigo = /** @type {any} */ (req.params).codigo;
        try {
          return await credentialCopy.listLojaAcessoForAdmin(codigo);
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.post('/lojas/:codigo/funcionarios', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const codigo = String(/** @type {any} */ (req.params).codigo || '');
        const body = /** @type {any} */ (req.body) || {};
        try {
          const clientRow = await refRepo.ensureClientFromRef(codigo);
          if (!clientRow?.id) {
            return reply.code(404).send({ error: 'Loja não encontrada no cadastro' });
          }
          const user = await storeUserService.createStoreUser(clientRow.id, {
            name: body.name,
            email: body.email,
            phone: body.phone,
            password: body.password,
            role: body.role === 'store_admin' ? 'store_admin' : 'store_attendant'
          });
          const acesso = await credentialCopy.listLojaAcessoForAdmin(codigo);
          return { ok: true, user, ...acesso };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.post('/lojas/:codigo/funcionarios/:userId/credenciais/copiar', async (req, reply) => {
        /** @type {any} */
        const r = req;
        if (!assertAdmin(req, reply)) return;
        const codigo = /** @type {any} */ (req.params).codigo;
        const userId = /** @type {any} */ (req.params).userId;
        const body = /** @type {any} */ (req.body) || {};
        try {
          const result = await credentialCopy.copyStoreUserCredentialsForAdmin(
            r.auth,
            codigo,
            userId,
            body.passwordOverride || body.senha || ''
          );
          return result;
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.post('/lojas/:codigo/credenciais/copiar', async (req, reply) => {
        /** @type {any} */
        const r = req;
        if (!assertAdmin(req, reply)) return;
        const codigo = /** @type {any} */ (req.params).codigo;
        const body = /** @type {any} */ (req.body) || {};
        try {
          const result = await credentialCopy.copyLojaCredentialsForAdmin(
            r.auth,
            codigo,
            body.passwordOverride || body.senha || ''
          );
          return result;
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.get('/users', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const items = await adminUserService.listAdminUsers();
        return { items };
      });

      scope.post('/users', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          const item = await adminUserService.createAdminUser(/** @type {any} */ (req.body) || {});
          const items = await adminUserService.listAdminUsers();
          return { item, items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.patch('/users/:id', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          const item = await adminUserService.updateAdminUser(/** @type {any} */ (req.params).id, /** @type {any} */ (req.body) || {});
          const items = await adminUserService.listAdminUsers();
          return { item, items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.post('/users/:id/reset-password', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          const body = /** @type {any} */ (req.body) || {};
          await adminUserService.resetAdminPassword(/** @type {any} */ (req.params).id, body.newPassword);
          return { ok: true };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });
    },
    { prefix: '/api/v1/admin' }
  );
}
