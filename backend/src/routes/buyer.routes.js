/**
 * Rotas do comprador — catálogo filtrado + criação de pedidos.
 */
import { assertBuyer } from '../middleware/attach-auth.js';
import * as clientRepo from '../services/client.service.js';
import * as orderService from '../services/order.service.js';
import * as authService from '../services/auth.service.js';
import * as refRepo from '../services/reference.service.js';
import * as exportFile from '../services/export-file.service.js';
import * as passwordAdmin from '../services/password-admin.service.js';
import * as storeUserService from '../services/store-user.service.js';
import * as orderEmailService from '../services/order-email.service.js';
import * as orderAttachmentService from '../services/order-attachment.service.js';
import { listUpcomingDeliveryDates } from '../utils/delivery-date.util.js';

/**
 * @param {any} auth
 */
function resolveBuyerClientId(auth) {
  if (!auth) return null;
  if (auth.role === 'buyer') return auth.sub;
  if (auth.role === 'store_admin' || auth.role === 'store_attendant') return auth.clientId || null;
  return null;
}

/**
 * @param {import('fastify').FastifyInstance} app
 */
export async function buyerRoutes(app) {
  await app.register(
    async (scope) => {
      scope.get('/catalog', async (req, reply) => {
        /** @type {any} */
        const r = req;
        if (!assertBuyer(req, reply)) return;
        const clientId = resolveBuyerClientId(r.auth);
        if (!clientId) return reply.code(401).send({ error: 'Sessao invalida' });
        const row = await clientRepo.findActiveClientById(clientId);
        if (!row) {
          return reply.code(401).send({ error: 'Sessao invalida' });
        }

        if (!row.ref_codigo || !row.empenho_id) {
          return reply.code(400).send({
            error: 'Cadastro incompleto: vincule telefone, cliente e empenho no painel admin.'
          });
        }
        const products = await refRepo.listProductsForEmpenhoCached(String(row.empenho_id));
        reply.header('Cache-Control', 'private, max-age=60');
        return reply.send({ products, source: 'empenho' });
      });

      scope.get('/store-profile', async (req, reply) => {
        /** @type {any} */
        const r = req;
        if (!assertBuyer(req, reply)) return;
        reply.header('Cache-Control', 'no-store, no-cache, must-revalidate');
        reply.header('Pragma', 'no-cache');
        const clientId = resolveBuyerClientId(r.auth);
        if (!clientId) return reply.code(401).send({ error: 'Sessao invalida' });
        const profile = await authService.getStoreProfileForBuyer(clientId);
        if (!profile) return reply.code(401).send({ error: 'Sessao invalida' });
        return { profile };
      });

      scope.get('/delivery-options', async (req, reply) => {
        /** @type {any} */
        const r = req;
        if (!assertBuyer(req, reply)) return;
        reply.header('Cache-Control', 'no-store, no-cache, must-revalidate');
        const clientId = resolveBuyerClientId(r.auth);
        if (!clientId) return reply.code(401).send({ error: 'Sessao invalida' });
        const row = await clientRepo.findActiveClientById(clientId);
        if (!row?.ref_codigo) {
          return reply.code(404).send({ error: 'Dias de entrega nao disponiveis' });
        }
        const deliveryDays = await refRepo.getDeliveryDays(row.ref_codigo);
        if (!deliveryDays) {
          return { options: [], deliveryDays: null };
        }
        const options = listUpcomingDeliveryDates(deliveryDays, new Date(), { maxDays: 21, limit: 8 });
        return { options, deliveryDays };
      });

      scope.get('/delivery-days', async (req, reply) => {
        /** @type {any} */
        const r = req;
        if (!assertBuyer(req, reply)) return;
        const clientId = resolveBuyerClientId(r.auth);
        if (!clientId) return reply.code(401).send({ error: 'Sessao invalida' });
        const row = await clientRepo.findActiveClientById(clientId);
        if (!row?.ref_codigo) {
          return reply.code(404).send({ error: 'Dias de entrega nao disponiveis' });
        }
        const deliveryDays = await refRepo.getDeliveryDays(row.ref_codigo);
        if (!deliveryDays) return reply.code(404).send({ error: 'Dias de entrega nao configurados' });
        return { deliveryDays };
      });

      scope.patch('/profile/password', async (req, reply) => {
        /** @type {any} */
        const r = req;
        if (!assertBuyer(req, reply)) return;
        if (r.auth.role !== 'buyer' && r.auth.role !== 'store_admin' && r.auth.role !== 'store_attendant') {
          return reply.code(403).send({ error: 'Perfil sem permissão' });
        }
        const body = /** @type {any} */ (req.body) || {};
        try {
          if (r.auth.role === 'buyer') {
            await passwordAdmin.changeBuyerPassword(r.auth.sub, body.currentPassword, body.newPassword);
          } else {
            await storeUserService.changeOwnStorePassword(r.auth.sub, body.currentPassword, body.newPassword);
          }
          return { ok: true };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.patch('/profile/email', async (req, reply) => {
        /** @type {any} */
        const r = req;
        if (!assertBuyer(req, reply)) return;
        const clientId = resolveBuyerClientId(r.auth);
        if (!clientId) return reply.code(401).send({ error: 'Sessao invalida' });
        const row = await clientRepo.findActiveClientById(clientId);
        if (!row?.ref_codigo) {
          return reply.code(400).send({ error: 'Perfil disponivel apenas para clientes do cadastro por telefone' });
        }
        const body = /** @type {any} */ (req.body) || {};
        try {
          if (r.auth.role === 'store_attendant') {
            await storeUserService.updateStoreUserLoginEmail(r.auth.sub, clientId, body.email);
          } else {
            await refRepo.updateClienteEmail(row.ref_codigo, body.email, { syncStoreAdmin: true });
          }
          const fresh = await clientRepo.findActiveClientById(clientId);
          const updated = await authService.buildBuyerDto(fresh);
          let user = null;
          if (r.auth.role === 'store_admin' || r.auth.role === 'store_attendant') {
            user = await storeUserService.getStoreUserById(r.auth.sub);
          }
          return { ok: true, client: updated, user };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.get('/orders', async (req, reply) => {
        /** @type {any} */
        const r = req;
        if (!assertBuyer(req, reply)) return;
        const limit = Number(/** @type {any} */ (req.query)?.limit) || 50;
        const clientId = resolveBuyerClientId(r.auth);
        if (!clientId) return reply.code(401).send({ error: 'Sessao invalida' });
        const orders = await orderService.listOrdersForClient(clientId, limit);
        return { orders };
      });

      scope.get('/orders/:orderId/attachments/:attachmentId', async (req, reply) => {
        /** @type {any} */
        const r = req;
        if (!assertBuyer(req, reply)) return;
        const clientId = resolveBuyerClientId(r.auth);
        if (!clientId) return reply.code(401).send({ error: 'Sessao invalida' });
        const orderId = String(/** @type {any} */ (req.params).orderId || '');
        const attachmentId = String(/** @type {any} */ (req.params).attachmentId || '');
        const pool = await import('../db/pool.js').then((m) => m.getPool());
        const { rows } = await pool.query('SELECT id FROM orders WHERE id = $1 AND client_id = $2', [
          orderId,
          clientId
        ]);
        if (!rows[0]) return reply.code(404).send({ error: 'Pedido nao encontrado' });
        const file = await orderAttachmentService.readAttachmentBuffer(attachmentId);
        if (!file || file.meta.orderId !== orderId) {
          return reply.code(404).send({ error: 'Anexo nao encontrado' });
        }
        return reply
          .header('Content-Type', file.meta.mimeType || 'application/octet-stream')
          .header('Content-Disposition', `inline; filename="${file.meta.fileName}"`)
          .send(file.buf);
      });

      scope.get('/orders/:orderId', async (req, reply) => {
        /** @type {any} */
        const r = req;
        if (!assertBuyer(req, reply)) return;
        const orderId = /** @type {any} */ (req.params).orderId;
        const clientId = resolveBuyerClientId(r.auth);
        if (!clientId) return reply.code(401).send({ error: 'Sessao invalida' });
        const order = await orderService.getOrderForClient(orderId, clientId);
        if (!order) {
          return reply.code(404).send({ error: 'Pedido nao encontrado' });
        }
        return { order };
      });

      scope.post('/orders', { bodyLimit: 100 * 1024 * 1024 }, async (req, reply) => {
        /** @type {any} */
        const r = req;
        if (!assertBuyer(req, reply)) return;
        const body = /** @type {any} */ (req.body) || {};
        const flowMode = body.flowMode;
        if (flowMode !== 'comprar' && flowMode !== 'trocas') {
          return reply.code(400).send({ error: 'flowMode invalido' });
        }
        try {
          const clientId = resolveBuyerClientId(r.auth);
          if (!clientId) return reply.code(401).send({ error: 'Sessao invalida' });
          const attachments =
            flowMode === 'trocas' && Array.isArray(body.attachments) ? body.attachments : [];
          const order = await orderService.createOrder(
            clientId,
            flowMode,
            body.observation || '',
            body.items || [],
            body.deliveryDate || null,
            attachments
          );
          const client = await orderService.getClientExportContext(clientId);
          const exportFormat = ['csv', 'xlsx', 'pdf'].includes(body.exportFormat) ? body.exportFormat : 'pdf';
          const artifact = await exportFile.createOrderExportArtifact(order.id, order, client, exportFormat, {
            buyerFacing: true
          });
          const email = await orderEmailService.sendOrderNotification(
            {
              ...order,
              attachmentCount: order.attachments?.length || 0
            },
            client
          );
          return {
            order,
            export: artifact,
            notification: email,
            attachmentWarnings: order.attachmentWarnings || []
          };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.get('/store-users', async (req, reply) => {
        /** @type {any} */
        const r = req;
        if (!assertBuyer(req, reply)) return;
        if (r.auth.role !== 'store_admin') {
          return reply.code(403).send({ error: 'Somente admin da loja pode gerenciar usuários.' });
        }
        const items = await storeUserService.listStoreUsersByClient(r.auth.clientId);
        return { items };
      });

      scope.post('/store-users', async (req, reply) => {
        /** @type {any} */
        const r = req;
        if (!assertBuyer(req, reply)) return;
        if (r.auth.role !== 'store_admin') {
          return reply.code(403).send({ error: 'Somente admin da loja pode criar usuários.' });
        }
        try {
          const item = await storeUserService.createStoreUser(r.auth.clientId, /** @type {any} */ (req.body) || {});
          const items = await storeUserService.listStoreUsersByClient(r.auth.clientId);
          return { item, items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.patch('/store-users/:userId', async (req, reply) => {
        /** @type {any} */
        const r = req;
        if (!assertBuyer(req, reply)) return;
        if (r.auth.role !== 'store_admin') {
          return reply.code(403).send({ error: 'Somente admin da loja pode editar usuários.' });
        }
        try {
          const userId = /** @type {any} */ (req.params).userId;
          const item = await storeUserService.updateStoreUser(r.auth.clientId, userId, /** @type {any} */ (req.body) || {});
          const items = await storeUserService.listStoreUsersByClient(r.auth.clientId);
          return { item, items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.post('/store-users/:userId/reset-password', async (req, reply) => {
        /** @type {any} */
        const r = req;
        if (!assertBuyer(req, reply)) return;
        if (r.auth.role !== 'store_admin') {
          return reply.code(403).send({ error: 'Somente admin da loja pode resetar senha.' });
        }
        try {
          const userId = /** @type {any} */ (req.params).userId;
          const body = /** @type {any} */ (req.body) || {};
          await storeUserService.resetStoreUserPassword(r.auth.clientId, userId, body.newPassword);
          return { ok: true };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });
    },
    { prefix: '/api/v1/buyer' }
  );
}
