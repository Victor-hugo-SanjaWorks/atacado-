/** E-mail para envio manual da planilha (mailto não anexa arquivo). */
export const PEDIDOS_EMAIL = import.meta.env?.VITE_PEDIDOS_EMAIL || 'pedidos@atacadojeronimo.com.br';

import { buildPedidoModeloMatrix } from '../../shared/pedido-modelo-export.mjs';
import { matrixToCsv } from './spreadsheetMatrix.js';

/**
 * @param {object} order
 * @param {object} [client]
 * @param {{ buyerFacing?: boolean }} [opts]
 */
export function buildOrderCsvRows(order, client, opts = {}) {
  const matrix = buildPedidoModeloMatrix({
    order,
    client: client || {},
    hideContract: Boolean(opts.buyerFacing)
  });
  return matrixToCsv(matrix);
}

export function downloadOrderCsv(order, client, opts = {}) {
  const body = buildOrderCsvRows(order, client, opts);
  const bom = '\ufeff';
  const blob = new Blob([bom + body], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeId = String(order.id || 'pedido').replace(/[^\w-]/g, '_');
  a.href = url;
  a.download = `pedido_${safeId}.csv`;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildPedidoMailtoUrl(order, client) {
  const subject = encodeURIComponent(`Pedido ${order.id} — ${client?.razaoSocial || 'Cliente'}`);
  const lines = [
    'Anexe o arquivo gerado ao confirmar o pedido (XLSX/CSV).',
    '',
    `Pedido: ${order.id}`,
    `Loja: ${client?.refCodigo || ''} — ${client?.fantasia || client?.razaoSocial || ''}`,
    `Total: R$ ${Number(order.total || 0).toFixed(2)}`
  ];
  const body = encodeURIComponent(lines.join('\n'));
  return `mailto:${PEDIDOS_EMAIL}?subject=${subject}&body=${body}`;
}

/**
 * @param {{ base64?: string, fileName?: string, mimeType?: string }} artifact
 */
export async function shareExportIfPossible(artifact) {
  if (!artifact?.base64) return false;
  const bin = atob(artifact.base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const blob = new Blob([bytes], { type: artifact.mimeType || 'application/octet-stream' });
  const file = new File([blob], artifact.fileName || 'pedido.xlsx', { type: blob.type });
  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Pedido atacado' });
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function shareOrderCsvIfPossible(order, client, opts = {}) {
  const body = buildOrderCsvRows(order, client, opts);
  const bom = '\ufeff';
  const blob = new Blob([bom + body], { type: 'text/csv;charset=utf-8;' });
  const safeId = String(order.id || 'pedido').replace(/[^\w-]/g, '_');
  const file = new File([blob], `pedido_${safeId}.csv`, { type: blob.type });
  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: 'Pedido atacado',
        text: `Pedido ${order.id}`
      });
      return true;
    } catch {
      return false;
    }
  }
  return false;
}
