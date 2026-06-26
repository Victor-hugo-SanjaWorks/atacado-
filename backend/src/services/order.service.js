/**
 * Pedidos — totais sempre recalculados no servidor (nunca confie no front).
 */
import fs from 'node:fs/promises';
import { getPool } from '../db/pool.js';
import { parseOrderQty } from '../utils/qty.util.js';
import { hasAnyDeliveryDay, isValidDeliveryDate, normalizeDateKey } from '../utils/delivery-date.util.js';
import { findActiveClientById, findActiveClientWithRefMeta, mapClientToDto } from './client.service.js';
import * as refRepo from './reference.service.js';
import * as orderAttachmentService from './order-attachment.service.js';

/**
 * @typedef {{ productId: string, mode: 'kg'|'pack', qty: number }} OrderItemInput
 */

/**
 * Cria pedido e itens em transação.
 * @param {string} clientId
 * @param {'comprar'|'trocas'} flowMode
 * @param {string} observation
 * @param {OrderItemInput[]} items
 * @param {string|null} [deliveryDateRaw] YYYY-MM-DD
 * @param {object[]} [attachments]
 */
export async function createOrder(clientId, flowMode, observation, items, deliveryDateRaw = null, attachments = []) {
  if (!Array.isArray(items) || items.length === 0) {
    const err = new Error('Itens obrigatorios');
    // @ts-ignore
    err.statusCode = 400;
    throw err;
  }

  const buyer = await findActiveClientById(clientId);
  if (!buyer) {
    const err = new Error('Cliente invalido');
    // @ts-ignore
    err.statusCode = 401;
    throw err;
  }

  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    let total = 0;
    const resolved = [];

    for (const line of items) {
      const { productId, mode } = line;
      const qty = parseOrderQty(line.qty, mode);
      if (qty <= 0 || qty > 999) {
        const err = new Error('Quantidade invalida');
        // @ts-ignore
        err.statusCode = 400;
        throw err;
      }
      if (mode !== 'kg' && mode !== 'pack') {
        const err = new Error('Modo invalido');
        // @ts-ignore
        err.statusCode = 400;
        throw err;
      }

      let productName;
      let unitLabel;
      let unitPrice;

      if (!buyer.ref_codigo || !buyer.empenho_id) {
        const err = new Error('Cliente sem empenho configurado');
        // @ts-ignore
        err.statusCode = 400;
        throw err;
      }

      const empProduct = await refRepo.getEmpenhoProduct(buyer.empenho_id, productId);
      if (!empProduct) {
        const err = new Error('Produto nao permitido para este empenho');
        // @ts-ignore
        err.statusCode = 403;
        throw err;
      }
      productName = empProduct.name;
      unitLabel = mode === 'kg' ? 'KG' : empProduct.packUnit || empProduct.unitLabel || 'UN';
      if (mode === 'kg') {
        if (!empProduct.allowKg) {
          throw Object.assign(new Error(`Produto ${empProduct.name} nao vendido por kg neste empenho`), {
            statusCode: 400
          });
        }
        if (empProduct.packWeightKg != null && empProduct.packWeightKg > 0) {
          const ratio = qty / empProduct.packWeightKg;
          const rounded = Math.round(ratio);
          if (Math.abs(ratio - rounded) > 0.001) {
            throw Object.assign(new Error(`Produto ${empProduct.name} por KG deve ser em múltiplos do pacote (${empProduct.packWeightKg.toLocaleString('pt-BR')} kg)`), {
              statusCode: 400
            });
          }
        }
        unitPrice = empProduct.priceKg;
      } else {
        if (!empProduct.allowPack) {
          throw Object.assign(new Error(`Produto ${empProduct.name} nao vendido por pacote neste empenho`), {
            statusCode: 400
          });
        }
        unitPrice = empProduct.pricePack;
      }

      const subtotal = Math.round(unitPrice * qty * 100) / 100;
      total += subtotal;
      resolved.push({
        productId,
        productName,
        mode,
        qty,
        unitLabel,
        unitPrice,
        subtotal,
        packWeightKg: empProduct.packWeightKg || null
      });
    }

    total = Math.round(total * 100) / 100;

    let deliveryDate = null;
    if (buyer.ref_codigo) {
      const deliveryDays = await refRepo.getDeliveryDays(buyer.ref_codigo);
      if (hasAnyDeliveryDay(deliveryDays)) {
        const key = String(deliveryDateRaw || '')
          .trim()
          .slice(0, 10);
        if (!key) {
          const err = new Error('Selecione o dia de entrega');
          // @ts-ignore
          err.statusCode = 400;
          throw err;
        }
        if (!isValidDeliveryDate(deliveryDays, key)) {
          const err = new Error('Dia de entrega invalido para esta loja');
          // @ts-ignore
          err.statusCode = 400;
          throw err;
        }
        deliveryDate = key;
      }
    }

    const {
      rows: [orderRow]
    } = await client.query(
      `INSERT INTO orders (client_id, flow_mode, total, observation, delivery_date)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, created_at, total, flow_mode, observation, delivery_date`,
      [clientId, flowMode, total, observation || '', deliveryDate]
    );

    const outItems = [];
    for (const r of resolved) {
      const { rows } = await client.query(
        `INSERT INTO order_items (order_id, product_id, product_name, mode, qty, unit_label, unit_price, subtotal, pack_weight_kg)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING product_id, product_name, mode, qty, unit_label, unit_price, subtotal, pack_weight_kg`,
        [orderRow.id, r.productId, r.productName, r.mode, r.qty, r.unitLabel, r.unitPrice, r.subtotal, r.packWeightKg]
      );
      outItems.push(rows[0]);
    }

    await client.query('COMMIT');

    let savedAttachments = [];
    let attachmentWarnings = [];
    if (flowMode === 'trocas' && Array.isArray(attachments) && attachments.length > 0) {
      const saved = await orderAttachmentService.saveOrderAttachments(orderRow.id, attachments);
      savedAttachments = saved.items;
      attachmentWarnings = saved.warnings;
    }

    return {
      id: orderRow.id,
      createdAt: orderRow.created_at,
      flowMode: orderRow.flow_mode,
      total: Number(orderRow.total),
      observation: orderRow.observation,
      deliveryDate: normalizeDateKey(orderRow.delivery_date),
      items: outItems.map((i) => ({
        id: i.product_id,
        name: i.product_name,
        mode: i.mode,
        qty: Number(i.qty),
        unitLabel: i.unit_label,
        unitPrice: Number(i.unit_price),
        subtotal: Number(i.subtotal)
      })),
      attachments: savedAttachments,
      attachmentWarnings
    };
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

/**
 * Lista pedidos do comprador logado (sem metadados internos).
 * @param {string} clientId
 * @param {number} [limit]
 */
export async function listOrdersForClient(clientId, limit = 50) {
  const pool = getPool();
  const lim = Math.min(Math.max(Number(limit) || 50, 1), 100);
  const { rows: orders } = await pool.query(
    `SELECT o.id, o.created_at, o.flow_mode, o.total, o.observation, o.delivery_date
     FROM orders o
     WHERE o.client_id = $1 AND o.archived_at IS NULL
     ORDER BY o.created_at DESC
     LIMIT $2`,
    [clientId, lim]
  );

  const ids = orders.map((o) => o.id);
  if (ids.length === 0) return [];

  const { rows: items } = await pool.query(
    `SELECT order_id, product_id, product_name, mode, qty, unit_label, unit_price, subtotal, pack_weight_kg
     FROM order_items WHERE order_id = ANY($1::uuid[])`,
    [ids]
  );

  const byOrder = new Map();
  for (const it of items) {
    if (!byOrder.has(it.order_id)) byOrder.set(it.order_id, []);
    byOrder.get(it.order_id).push(mapOrderItemRow(it));
  }

  const { rows: attachRows } = await pool.query(
    `SELECT order_id, COUNT(*)::int AS n FROM order_attachments WHERE order_id = ANY($1::uuid[]) GROUP BY order_id`,
    [ids]
  );
  const attachCountByOrder = new Map(attachRows.map((r) => [r.order_id, r.n]));

  return orders.map((o) => ({
    id: o.id,
    createdAt: o.created_at,
    flowMode: o.flow_mode,
    total: Number(o.total),
    observation: o.observation,
    deliveryDate: normalizeDateKey(o.delivery_date),
    items: byOrder.get(o.id) || [],
    attachmentCount: attachCountByOrder.get(o.id) || 0
  }));
}

/**
 * @param {object} it
 */
function mapOrderItemRow(it) {
  return {
    id: it.product_id,
    name: it.product_name,
    mode: it.mode,
    qty: Number(it.qty),
    unitLabel: it.unit_label,
    unitPrice: Number(it.unit_price),
    subtotal: Number(it.subtotal),
    packWeightKg: it.pack_weight_kg != null ? Number(it.pack_weight_kg) : null
  };
}

/**
 * Pedido do comprador (só se for dele).
 * @param {string} orderId
 * @param {string} clientId
 */
export async function getOrderForClient(orderId, clientId) {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT id FROM orders WHERE id = $1 AND client_id = $2`,
    [orderId, clientId]
  );
  if (!rows[0]) return null;

  const order = await getOrderById(orderId);
  if (!order) return null;

  return {
    id: order.id,
    createdAt: order.createdAt,
    flowMode: order.flowMode,
    total: order.total,
    observation: order.observation,
    deliveryDate: order.deliveryDate || null,
    items: order.items,
    attachments: order.attachments || [],
    attachmentCount: order.attachments?.length || 0
  };
}

/**
 * Lista pedidos recentes (admin) com filtros opcionais.
 * Datas em YYYY-MM-DD — intervalo inclusivo no fuso America/Sao_Paulo.
 * @param {object} [options]
 * @param {number} [options.limit]
 * @param {string|null} [options.dateFrom]
 * @param {string|null} [options.dateTo]
 * @param {string|null} [options.refCodigo]
 * @param {string|null} [options.cnpj]
 * @param {number|null} [options.minTotal]
 * @param {number|null} [options.maxTotal]
 * @param {boolean} [options.includeArchived]
 */
export async function listRecentOrders(options = {}) {
  const pool = getPool();
  const limit = options.limit ?? 80;
  const lim = Math.min(Math.max(Number(limit) || 80, 1), 500);
  const dateFrom = options.dateFrom ? String(options.dateFrom).slice(0, 10) : null;
  const dateTo = options.dateTo ? String(options.dateTo).slice(0, 10) : null;
  const refCodigo = options.refCodigo ? String(options.refCodigo).trim() : null;
  const cnpj = options.cnpj ? String(options.cnpj).replace(/\D/g, '') : null;
  let minTotal =
    options.minTotal != null && options.minTotal !== '' && !Number.isNaN(Number(options.minTotal))
      ? Number(options.minTotal)
      : null;
  let maxTotal =
    options.maxTotal != null && options.maxTotal !== '' && !Number.isNaN(Number(options.maxTotal))
      ? Number(options.maxTotal)
      : null;
  if (minTotal != null && maxTotal != null && minTotal > maxTotal) {
    [minTotal, maxTotal] = [maxTotal, minTotal];
  }

  const conditions = [];
  const params = [];
  let n = 1;

  if (dateFrom) {
    const end = dateTo || dateFrom;
    if (end === dateFrom) {
      conditions.push(`(o.created_at AT TIME ZONE 'America/Sao_Paulo')::date = $${n}::date`);
      params.push(dateFrom);
      n += 1;
    } else {
      const from = dateFrom <= end ? dateFrom : end;
      const to = dateFrom <= end ? end : dateFrom;
      conditions.push(`(o.created_at AT TIME ZONE 'America/Sao_Paulo')::date >= $${n}::date`);
      params.push(from);
      n += 1;
      conditions.push(`(o.created_at AT TIME ZONE 'America/Sao_Paulo')::date <= $${n}::date`);
      params.push(to);
      n += 1;
    }
  } else if (dateTo) {
    conditions.push(`(o.created_at AT TIME ZONE 'America/Sao_Paulo')::date <= $${n}::date`);
    params.push(dateTo);
    n += 1;
  }

  if (refCodigo) {
    conditions.push(`c.ref_codigo = $${n}`);
    params.push(refCodigo);
    n += 1;
  }

  if (cnpj) {
    conditions.push(`c.cnpj_digits = $${n}`);
    params.push(cnpj);
    n += 1;
  }

  if (minTotal != null) {
    conditions.push(`o.total >= $${n}`);
    params.push(minTotal);
    n += 1;
  }

  if (maxTotal != null) {
    conditions.push(`o.total <= $${n}`);
    params.push(maxTotal);
    n += 1;
  }

  if (!options.includeArchived) {
    conditions.push('o.archived_at IS NULL');
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  params.push(lim);

  const { rows: orders } = await pool.query(
    `SELECT o.id, o.created_at, o.flow_mode, o.total, o.observation,
            o.archived_at, o.archive_comment,
            c.cnpj_digits, c.razao_social, c.empenho_id, c.empenho_label, c.ref_codigo
     FROM orders o
     JOIN clients c ON c.id = o.client_id
     ${where}
     ORDER BY o.created_at DESC
     LIMIT $${n}`,
    params
  );

  const ids = orders.map((o) => o.id);
  if (ids.length === 0) return [];

  const { rows: items } = await pool.query(
    `SELECT order_id, product_id, product_name, mode, qty, unit_label, unit_price, subtotal, pack_weight_kg
     FROM order_items WHERE order_id = ANY($1::uuid[])`,
    [ids]
  );

  const byOrder = new Map();
  for (const it of items) {
    if (!byOrder.has(it.order_id)) byOrder.set(it.order_id, []);
    byOrder.get(it.order_id).push(mapOrderItemRow(it));
  }

  const { rows: attachRows } = await pool.query(
    `SELECT order_id, COUNT(*)::int AS n FROM order_attachments WHERE order_id = ANY($1::uuid[]) GROUP BY order_id`,
    [ids]
  );
  const attachCountByOrder = new Map(attachRows.map((r) => [r.order_id, r.n]));

  return orders.map((o) => mapAdminOrderSummary(o, byOrder, attachCountByOrder));
}

/**
 * @param {object} o
 * @param {Map} byOrder
 * @param {Map} attachCountByOrder
 */
function mapAdminOrderSummary(o, byOrder, attachCountByOrder) {
  return {
    id: o.id,
    createdAt: o.created_at,
    flowMode: o.flow_mode,
    total: Number(o.total),
    observation: o.observation,
    archivedAt: o.archived_at || null,
    archiveComment: o.archive_comment || '',
    clientCnpj: o.cnpj_digits,
    clientRazaoSocial: o.razao_social,
    refCodigo: o.ref_codigo,
    empenhoId: o.empenho_id,
    empenhoLabel: o.empenho_label,
    items: byOrder.get(o.id) || [],
    attachmentCount: attachCountByOrder.get(o.id) || 0
  };
}

/**
 * Pedido único com itens e dados do cliente (exportação / detalhe).
 * @param {string} orderId
 */
export async function getOrderById(orderId) {
  const pool = getPool();
  const { rows: orders } = await pool.query(
    `SELECT o.id, o.created_at, o.flow_mode, o.total, o.observation, o.delivery_date,
            o.archived_at, o.archive_comment,
            c.cnpj_digits, c.razao_social, c.empenho_id, c.empenho_label, c.ref_codigo
     FROM orders o
     JOIN clients c ON c.id = o.client_id
     WHERE o.id = $1`,
    [orderId]
  );
  const o = orders[0];
  if (!o) return null;

  const { rows: items } = await pool.query(
    `SELECT product_id, product_name, mode, qty, unit_label, unit_price, subtotal, pack_weight_kg
     FROM order_items WHERE order_id = $1`,
    [orderId]
  );

  const attachments = await orderAttachmentService.listAttachmentsByOrderId(orderId);

  return {
    id: o.id,
    createdAt: o.created_at,
    flowMode: o.flow_mode,
    total: Number(o.total),
    observation: o.observation,
    deliveryDate: normalizeDateKey(o.delivery_date),
    archivedAt: o.archived_at || null,
    archiveComment: o.archive_comment || '',
    clientCnpj: o.cnpj_digits,
    clientRazaoSocial: o.razao_social,
    empenhoId: o.empenho_id,
    empenhoLabel: o.empenho_label,
    refCodigo: o.ref_codigo,
    items: items.map((it) => mapOrderItemRow(it)),
    attachments
  };
}

/**
 * @param {string} comment
 */
export function normalizeArchiveComment(comment) {
  return String(comment || '').trim();
}

/**
 * @param {string} orderId
 * @param {string} [comment]
 */
export async function archiveOrder(orderId, comment = '') {
  const id = String(orderId || '').trim();
  if (!id) {
    throw Object.assign(new Error('Pedido invalido'), { statusCode: 400 });
  }
  const archiveComment = normalizeArchiveComment(comment);
  const pool = getPool();
  const { rowCount } = await pool.query(
    `UPDATE orders SET archived_at = now(), archive_comment = $2
     WHERE id = $1 AND archived_at IS NULL`,
    [id, archiveComment || null]
  );
  if (!rowCount) {
    const { rows } = await pool.query('SELECT archived_at FROM orders WHERE id = $1', [id]);
    if (!rows[0]) {
      throw Object.assign(new Error('Pedido nao encontrado'), { statusCode: 404 });
    }
    throw Object.assign(new Error('Pedido ja arquivado'), { statusCode: 409 });
  }
  return { ok: true };
}

/**
 * @param {string} orderId
 */
export async function deleteOrder(orderId) {
  const id = String(orderId || '').trim();
  if (!id) {
    throw Object.assign(new Error('Pedido invalido'), { statusCode: 400 });
  }
  const pool = getPool();
  const { rows: exportRows } = await pool.query('SELECT storage_path FROM order_exports WHERE order_id = $1', [id]);
  
  await pool.query('DELETE FROM order_items WHERE order_id = $1', [id]);
  await pool.query('DELETE FROM order_exports WHERE order_id = $1', [id]);
  await pool.query('DELETE FROM order_attachments WHERE order_id = $1', [id]);

  const { rowCount } = await pool.query('DELETE FROM orders WHERE id = $1', [id]);
  if (!rowCount) {
    throw Object.assign(new Error('Pedido nao encontrado'), { statusCode: 404 });
  }
  for (const row of exportRows) {
    if (!row.storage_path) continue;
    try {
      await fs.unlink(row.storage_path);
    } catch {
      /* ignore */
    }
  }
  await orderAttachmentService.deleteOrderUploadDir(id);
  return { ok: true };
}

/**
 * @param {string} clientId
 */
export async function getClientExportContext(clientId) {
  const row = await findActiveClientById(clientId);
  if (!row) return null;
  const { buildBuyerDto } = await import('./auth.service.js');
  return buildBuyerDto(row);
}
