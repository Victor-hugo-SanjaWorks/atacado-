/**
 * Admin — dados de referência (planilhas / empenho).
 */
import { apiDelete, apiFetch, apiPostJson, apiPutJson } from './http.js';

// --- Leitura ---
export function fetchDeliveryDays() {
  return apiFetch('/api/v1/admin/ref/dias-entrega');
}

export function fetchRefClientes() {
  return apiFetch('/api/v1/admin/ref/clientes');
}

export function fetchEmpenhosIndex() {
  return apiFetch('/api/v1/admin/ref/empenhos');
}

export function createEmpenho(idEmpenho, nome = '') {
  return apiPostJson('/api/v1/admin/ref/empenhos', { idEmpenho, nome });
}

export function setEmpenhoAtivo(idEmpenho, ativo) {
  return apiPutJson(`/api/v1/admin/ref/empenhos/${encodeURIComponent(idEmpenho)}/ativo`, { ativo });
}

export function fetchRefTelefones(clienteCodigo) {
  const q = clienteCodigo ? `?clienteCodigo=${encodeURIComponent(clienteCodigo)}` : '';
  return apiFetch(`/api/v1/admin/ref/telefones${q}`);
}

export function fetchClientesEmpenho() {
  return apiFetch('/api/v1/admin/ref/clientes-empenho');
}

export function fetchProdutosEmpenho(idEmpenho) {
  const q = idEmpenho ? `?idEmpenho=${encodeURIComponent(idEmpenho)}` : '';
  return apiFetch(`/api/v1/admin/ref/produtos-empenho${q}`, { cache: 'no-store' });
}

// --- Bulk save / delete ---
export function bulkSaveClientes(items) {
  return apiPostJson('/api/v1/admin/ref/bulk/clientes', { items });
}

export function bulkDeleteClientes(codigos) {
  return apiPostJson('/api/v1/admin/ref/bulk/clientes/delete', { codigos });
}

export function bulkSaveDeliveryDays(items) {
  return apiPostJson('/api/v1/admin/ref/bulk/dias-entrega', { items });
}

export function bulkDeleteDeliveryDays(clienteCodigos) {
  return apiPostJson('/api/v1/admin/ref/bulk/dias-entrega/delete', { clienteCodigos });
}

export function bulkSaveTelefones(items) {
  return apiPostJson('/api/v1/admin/ref/bulk/telefones', { items });
}

export function bulkDeleteTelefones(ids) {
  return apiPostJson('/api/v1/admin/ref/bulk/telefones/delete', { ids });
}

export function bulkSaveClientesEmpenho(items) {
  return apiPostJson('/api/v1/admin/ref/bulk/clientes-empenho', { items });
}

export function bulkDeleteClientesEmpenho(pairs) {
  return apiPostJson('/api/v1/admin/ref/bulk/clientes-empenho/delete', { pairs });
}

export function bulkSaveProdutosEmpenho(items) {
  return apiPostJson('/api/v1/admin/ref/bulk/produtos-empenho', { items });
}

export function bulkDeleteProdutosEmpenho(pairs) {
  return apiPostJson('/api/v1/admin/ref/bulk/produtos-empenho/delete', { pairs });
}

export function copyProdutosEmpenho(fromEmpenho, toEmpenho) {
  return apiPostJson('/api/v1/admin/ref/produtos-empenho/copiar', { fromEmpenho, toEmpenho });
}
