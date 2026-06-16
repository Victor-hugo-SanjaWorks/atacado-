/**
 * Exportação de pedidos — XLSX/CSV com link público temporário e base64.
 */
import { apiFetch, apiPostJson } from './http.js';

/**
 * @param {string} orderId
 * @param {'csv'|'xlsx'|'pdf'} [format]
 */
export function createOrderExport(orderId, format = 'pdf') {
  return apiPostJson(`/api/v1/exports/pedido/${encodeURIComponent(orderId)}`, { format });
}

/** Preview admin (matriz de exemplo). */
export function previewExportTemplate() {
  return apiPostJson('/api/v1/exports/preview', {});
}
