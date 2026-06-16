/**
 * Admin — CRUD dos dados de referência (planilhas) e reimportação CSV.
 */
import { assertAdmin } from '../middleware/attach-auth.js';
import * as refService from '../services/reference.service.js';

/**
 * @param {import('fastify').FastifyInstance} app
 */
export async function adminReferenceRoutes(app) {
  await app.register(
    async (scope) => {
      scope.post('/reimport', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const counts = await refService.importFromCsvDir();
        return { ok: true, counts };
      });

      // Dias de entrega (somente admin edita)
      scope.get('/dias-entrega', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const items = await refService.listAllDeliveryDays();
        return { items };
      });

      scope.post('/dias-entrega', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          const item = await refService.upsertDeliveryDays(/** @type {any} */ (req.body) || {});
          const items = await refService.listAllDeliveryDays();
          return { item, items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.put('/dias-entrega/:clienteCodigo', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          const body = { ...(/** @type {any} */ (req.body) || {}), clienteCodigo: /** @type {any} */ (req.params).clienteCodigo };
          const item = await refService.upsertDeliveryDays(body);
          const items = await refService.listAllDeliveryDays();
          return { item, items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.delete('/dias-entrega/:clienteCodigo', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        await refService.deleteDeliveryDays(/** @type {any} */ (req.params).clienteCodigo);
        const items = await refService.listAllDeliveryDays();
        return { items };
      });

      // Clientes referência
      scope.get('/clientes', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const items = await refService.listRefClientes();
        return { items };
      });

      scope.post('/clientes', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          await refService.upsertRefCliente(/** @type {any} */ (req.body) || {});
          const items = await refService.listRefClientes();
          return { items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.put('/clientes/:codigo', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          const body = { ...(/** @type {any} */ (req.body) || {}), codigo: /** @type {any} */ (req.params).codigo };
          await refService.upsertRefCliente(body);
          const items = await refService.listRefClientes();
          return { items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.delete('/clientes/:codigo', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        await refService.deleteRefCliente(/** @type {any} */ (req.params).codigo);
        const items = await refService.listRefClientes();
        return { items };
      });

      // Telefones
      scope.get('/telefones', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const q = /** @type {any} */ (req.query);
        const items = await refService.listRefTelefones(q.clienteCodigo ? String(q.clienteCodigo) : undefined);
        return { items };
      });

      scope.post('/telefones', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          const item = await refService.createRefTelefone(/** @type {any} */ (req.body) || {});
          const items = await refService.listRefTelefones();
          return { item, items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.put('/telefones/:id', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          const item = await refService.updateRefTelefone(Number(/** @type {any} */ (req.params).id), /** @type {any} */ (req.body) || {});
          const items = await refService.listRefTelefones();
          return { item, items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.delete('/telefones/:id', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        await refService.deleteRefTelefone(Number(/** @type {any} */ (req.params).id));
        const items = await refService.listRefTelefones();
        return { items };
      });

      scope.get('/empenhos', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const items = await refService.listEmpenhosIndex();
        return { items };
      });

      scope.post('/empenhos', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          const body = /** @type {any} */ (req.body) || {};
          const item = await refService.createEmpenho(body.idEmpenho, body.nome);
          const items = await refService.listEmpenhosIndex();
          return { item, items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.patch('/empenhos/:idEmpenho/ativo', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          const body = /** @type {any} */ (req.body) || {};
          const item = await refService.setEmpenhoAtivo(
            /** @type {any} */ (req.params).idEmpenho,
            body.ativo !== false
          );
          const items = await refService.listEmpenhosIndex();
          return { item, items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      // Cliente ↔ empenho
      scope.get('/clientes-empenho', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const items = await refService.listClientesEmpenho();
        return { items };
      });

      scope.post('/clientes-empenho', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          const item = await refService.upsertClienteEmpenho(/** @type {any} */ (req.body) || {});
          const items = await refService.listClientesEmpenho();
          return { item, items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.delete('/clientes-empenho/:idEmpenho/:clienteCodigo', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        await refService.deleteClienteEmpenho(
          /** @type {any} */ (req.params).idEmpenho,
          /** @type {any} */ (req.params).clienteCodigo
        );
        const items = await refService.listClientesEmpenho();
        return { items };
      });

      // Produtos por empenho
      scope.get('/produtos-empenho', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const q = /** @type {any} */ (req.query);
        const items = await refService.listProdutosEmpenho(q.idEmpenho ? String(q.idEmpenho) : undefined);
        return { items };
      });

      scope.post('/produtos-empenho', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          const item = await refService.upsertProdutoEmpenho(/** @type {any} */ (req.body) || {});
          const items = await refService.listProdutosEmpenho(item.idEmpenho);
          return { item, items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.put('/produtos-empenho/:idEmpenho/:codigoProduto', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          const p = /** @type {any} */ (req.params);
          const body = { ...(/** @type {any} */ (req.body) || {}), idEmpenho: p.idEmpenho, codigoProduto: p.codigoProduto };
          const item = await refService.upsertProdutoEmpenho(body);
          const items = await refService.listProdutosEmpenho(p.idEmpenho);
          return { item, items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.delete('/produtos-empenho/:idEmpenho/:codigoProduto', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const p = /** @type {any} */ (req.params);
        await refService.deleteProdutoEmpenho(p.idEmpenho, p.codigoProduto);
        const items = await refService.listProdutosEmpenho(p.idEmpenho);
        return { items };
      });

      // --- Bulk (salvar / excluir muitas linhas de uma vez) ---
      scope.post('/bulk/clientes', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          const items = await refService.bulkUpsertRefClientes(/** @type {any} */ (req.body)?.items || []);
          return { items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.post('/bulk/clientes/delete', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const codigos = /** @type {any} */ (req.body)?.codigos || [];
        const items = await refService.bulkDeleteRefClientes(codigos);
        return { items };
      });

      scope.post('/bulk/dias-entrega', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          const items = await refService.bulkUpsertDeliveryDays(/** @type {any} */ (req.body)?.items || []);
          return { items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.post('/bulk/dias-entrega/delete', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const clienteCodigos = /** @type {any} */ (req.body)?.clienteCodigos || [];
        const items = await refService.bulkDeleteDeliveryDays(clienteCodigos);
        return { items };
      });

      scope.post('/bulk/telefones', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          const items = await refService.bulkUpsertTelefones(/** @type {any} */ (req.body)?.items || []);
          return { items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.post('/bulk/telefones/delete', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const ids = (/** @type {any} */ (req.body)?.ids || []).map(Number);
        const items = await refService.bulkDeleteTelefones(ids);
        return { items };
      });

      scope.post('/bulk/clientes-empenho', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          const items = await refService.bulkUpsertClientesEmpenho(/** @type {any} */ (req.body)?.items || []);
          return { items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.post('/bulk/clientes-empenho/delete', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const pairs = /** @type {any} */ (req.body)?.pairs || [];
        const items = await refService.bulkDeleteClientesEmpenho(pairs);
        return { items };
      });

      scope.post('/bulk/produtos-empenho', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          const items = await refService.bulkUpsertProdutosEmpenho(/** @type {any} */ (req.body)?.items || []);
          return { items };
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });

      scope.post('/bulk/produtos-empenho/delete', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        const pairs = /** @type {any} */ (req.body)?.pairs || [];
        const items = await refService.bulkDeleteProdutosEmpenho(pairs);
        return { items };
      });

      scope.post('/produtos-empenho/copiar', async (req, reply) => {
        if (!assertAdmin(req, reply)) return;
        try {
          const body = /** @type {any} */ (req.body) || {};
          const result = await refService.copyProdutosEmpenho(body.fromEmpenho, body.toEmpenho);
          return result;
        } catch (e) {
          const code = /** @type {any} */ (e).statusCode || 400;
          return reply.code(code).send({ error: /** @type {Error} */ (e).message });
        }
      });
    },
    { prefix: '/api/v1/admin/ref' }
  );
}
