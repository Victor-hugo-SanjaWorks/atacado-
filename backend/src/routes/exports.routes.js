/**
 * Exportação de pedidos — arquivo temporário, URL pública e base64.
 */
import { assertAdmin, assertBuyer } from '../middleware/attach-auth.js';
import * as exportFile from '../services/export-file.service.js';
import * as orderService from '../services/order.service.js';
import { buildPedidoExportMatrix } from '../services/pedido-export.builder.js';
import { matrixToCsv } from '../utils/spreadsheet-matrix.util.js';

/**
 * @param {import('fastify').FastifyInstance} app
 */
export async function exportRoutes(app) {
  app.get('/api/v1/exports/public/:token', async (req, reply) => {
    const token = /** @type {any} */ (req.params).token;
    const row = await exportFile.getExportByToken(token);
    if (!row) {
      return reply.code(404).send({ error: 'Arquivo nao encontrado ou expirado' });
    }
    const buf = await exportFile.readExportFile(row);
    return reply
      .header('Content-Type', row.mime_type)
      .header('Content-Disposition', `attachment; filename="${row.file_name}"`)
      .send(buf);
  });

  await app.register(
    async (scope) => {
      scope.post('/pedido/:orderId', async (req, reply) => {
        /** @type {any} */
        const r = req;
        const isAdmin = r.auth?.role === 'admin';
        const isBuyer = r.auth?.role === 'buyer' || r.auth?.role === 'store_admin' || r.auth?.role === 'store_attendant';
        if (!isAdmin && !isBuyer) {
          return reply.code(401).send({ error: 'Nao autenticado' });
        }

        const orderId = /** @type {any} */ (req.params).orderId;
        const body = /** @type {any} */ (req.body) || {};
        const format = ['csv', 'xlsx', 'pdf'].includes(body.format) ? body.format : 'pdf';

        const order = await orderService.getOrderById(orderId);
        if (!order) {
          return reply.code(404).send({ error: 'Pedido nao encontrado' });
        }

        if (isBuyer) {
          const buyerClientId = r.auth.role === 'buyer' ? r.auth.sub : r.auth.clientId;
          if (!buyerClientId) {
            return reply.code(401).send({ error: 'Sessao invalida' });
          }
          const pool = await import('../db/pool.js').then((m) => m.getPool());
          const { rows } = await pool.query('SELECT client_id FROM orders WHERE id = $1', [orderId]);
          if (!rows[0] || rows[0].client_id !== buyerClientId) {
            return reply.code(403).send({ error: 'Pedido de outro cliente' });
          }
        }

        const client = {
          razaoSocial: order.clientRazaoSocial,
          empenhoId: order.empenhoId,
          empenhoLabel: order.empenhoLabel,
          refCodigo: order.refCodigo,
          fantasia: body.fantasia || order.clientRazaoSocial
        };

        const buyerClientId = isBuyer ? (r.auth.role === 'buyer' ? r.auth.sub : r.auth.clientId) : null;
        const bundle = buyerClientId ? await orderService.getClientExportContext(buyerClientId) : null;
        if (bundle) {
          client.fantasia = bundle.fantasia || bundle.razaoSocial;
          client.refCodigo = bundle.refCodigo;
        }

        const artifact = await exportFile.createOrderExportArtifact(orderId, order, client, format, {
          buyerFacing: isBuyer
        });
        return { ok: true, ...artifact };
      });

      scope.post('/preview', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const body = /** @type {any} */ (req.body) || {};
        const sampleOrder = body.order || {
          id: '00000000-0000-0000-0000-000000000001',
          createdAt: new Date().toISOString(),
          flowMode: 'comprar',
          total: 128.5,
          observation: 'Exemplo de observação',
          items: [
            { id: '101', name: 'Tomate', mode: 'kg', qty: 12, unitLabel: 'kg', subtotal: 96 },
            { id: '102', name: 'Alface', mode: 'pack', qty: 4, unitLabel: 'cx', subtotal: 32.5 }
          ]
        };
        const sampleClient = body.client || {
          fantasia: 'Loja Exemplo',
          razaoSocial: 'Comercio Exemplo LTDA',
          empenhoId: '2522',
          empenhoLabel: 'Empenho 2522',
          refCodigo: '488'
        };
        const matrix = await buildPedidoExportMatrix({ order: sampleOrder, client: sampleClient });
        return {
          ok: true,
          matrix,
          csvPreview: matrixToCsv(matrix)
        };
      });
    },
    { prefix: '/api/v1/exports' }
  );
}
