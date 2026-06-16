/**
 * Exportação de pedido — layout modelo (CSV/XLSX).
 */
import XLSX from 'xlsx';
import { buildPedidoModeloMatrix } from '../../shared/pedido-modelo-export.mjs';
import { matrixToCsv } from '../utils/spreadsheet-matrix.util.js';
import * as refRepo from './reference.service.js';
import { buildPedidoPdfBuffer } from './pedido-pdf.builder.js';

/** Rótulos que o comprador não deve ver (legado — matriz modelo não usa mais). */
const BUYER_HIDDEN_LABELS = /^(\s*)(c[oó]d\.?\s*contrato|contrato|n[oº°]?\s*empenho|empenho|c[oó]digo\s*loja)\s*:?\s*$/i;

/**
 * @param {unknown[][]} matrix
 */
export function stripInternalRowsForBuyer(matrix) {
  if (!Array.isArray(matrix)) return matrix;
  return matrix.filter((row) => {
    if (!Array.isArray(row)) return true;
    return !row.some((cell) => BUYER_HIDDEN_LABELS.test(String(cell ?? '').trim()));
  });
}

/**
 * @param {object} order
 * @param {object} client
 */
async function buildProductExportMaps(order, client) {
  const priceKgByProductId = /** @type {Record<string, number>} */ ({});
  const productMetaByProductId = /** @type {Record<string, { descricao?: string, corte?: string, espessura?: string, nomeProduto?: string }>} */ ({});
  const empenhoId = client?.empenhoId;
  if (!empenhoId) return { priceKgByProductId, productMetaByProductId };
  for (const item of order.items || []) {
    try {
      const emp = await refRepo.getEmpenhoProduct(empenhoId, item.id);
      if (!emp) continue;
      const key = String(item.id);
      if (emp.priceKg) priceKgByProductId[key] = Number(emp.priceKg);
      productMetaByProductId[key] = {
        descricao: emp.name || '',
        corte: emp.corte || '',
        espessura: emp.espessura || '',
        nomeProduto: emp.nomeProduto || ''
      };
    } catch {
      /* produto removido do empenho */
    }
  }
  return { priceKgByProductId, productMetaByProductId };
}

/**
 * @typedef {object} PedidoExportInput
 * @property {object} order
 * @property {object} client
 */

/**
 * @param {PedidoExportInput} input
 * @returns {Promise<unknown[][]>}
 */
export async function buildPedidoExportMatrix({ order, client, hideContract = false }) {
  const { priceKgByProductId, productMetaByProductId } = await buildProductExportMaps(order, client);
  return buildPedidoModeloMatrix({
    order,
    client,
    hideContract,
    priceKgByProductId,
    productMetaByProductId
  });
}

/**
 * @param {PedidoExportInput} input
 * @param {'csv'|'xlsx'|'pdf'} format
 */
export async function buildPedidoExportBuffer({ order, client, hideContract = false }, format = 'xlsx') {
  if (format === 'pdf') {
    const buffer = await buildPedidoPdfBuffer(order, client);
    return { buffer, mimeType: 'application/pdf', ext: 'pdf' };
  }

  const matrix = await buildPedidoExportMatrix({ order, client, hideContract });

  if (format === 'csv') {
    const body = matrixToCsv(matrix);
    return { buffer: Buffer.from('\ufeff' + body, 'utf8'), mimeType: 'text/csv;charset=utf-8', ext: 'csv' };
  }

  const ws = XLSX.utils.aoa_to_sheet(matrix);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Pedido');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  return {
    buffer: buf,
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ext: 'xlsx'
  };
}
