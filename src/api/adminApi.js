/**
 * Painel admin — pedidos e senhas.
 */
import { apiDelete, apiFetch, apiPatchJson, apiPostJson } from './http.js';

/**
 * @param {object} [filters]
 * @param {number} [filters.limit]
 * @param {string|null} [filters.dateFrom] YYYY-MM-DD
 * @param {string|null} [filters.dateTo] YYYY-MM-DD
 * @param {string|null} [filters.refCodigo]
 * @param {string|null} [filters.cnpj]
 * @param {string|number|null} [filters.minTotal]
 * @param {string|number|null} [filters.maxTotal]
 * @param {boolean} [filters.includeArchived]
 */
export function fetchOrderAnalytics(filters = {}) {
  const p = new URLSearchParams();
  if (filters.dateFrom) p.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) p.set('dateTo', filters.dateTo);
  const q = p.toString();
  return apiFetch(`/api/v1/admin/orders/analytics${q ? `?${q}` : ''}`);
}

export function fetchAdminOrders(filters = {}) {
  const p = new URLSearchParams();
  const limit = filters.limit ?? 200;
  p.set('limit', String(limit));
  if (filters.dateFrom) p.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) p.set('dateTo', filters.dateTo);
  if (filters.refCodigo) p.set('refCodigo', filters.refCodigo);
  if (filters.cnpj) p.set('cnpj', String(filters.cnpj).replace(/\D/g, ''));
  if (filters.minTotal != null && filters.minTotal !== '' && !Number.isNaN(Number(filters.minTotal))) {
    p.set('minTotal', String(filters.minTotal));
  }
  if (filters.maxTotal != null && filters.maxTotal !== '' && !Number.isNaN(Number(filters.maxTotal))) {
    p.set('maxTotal', String(filters.maxTotal));
  }
  if (filters.includeArchived) p.set('includeArchived', '1');
  return apiFetch(`/api/v1/admin/orders?${p.toString()}`);
}

/**
 * @param {string} orderId
 * @param {string} [comment]
 */
export function archiveAdminOrder(orderId, comment = '') {
  return apiPatchJson(`/api/v1/admin/orders/${encodeURIComponent(orderId)}/archive`, { comment });
}

/**
 * @param {string} orderId
 */
export function deleteAdminOrder(orderId) {
  return apiDelete(`/api/v1/admin/orders/${encodeURIComponent(orderId)}`);
}

/**
 * @param {string} orderId
 */
export function fetchAdminOrder(orderId) {
  return apiFetch(`/api/v1/admin/orders/${encodeURIComponent(orderId)}`);
}

/**
 * @param {string} orderId
 * @param {string} attachmentId
 */
export function adminOrderAttachmentUrl(orderId, attachmentId) {
  return `/api/v1/admin/orders/${encodeURIComponent(orderId)}/attachments/${encodeURIComponent(attachmentId)}`;
}

/**
 * @param {string} currentPassword
 * @param {string} newPassword
 */
export function changeAdminPassword(currentPassword, newPassword) {
  return apiPatchJson('/api/v1/admin/me/password', { currentPassword, newPassword });
}

/**
 * @param {string} codigo ref_codigo da loja
 * @param {string} newPassword vazio remove a senha
 */
export function setClientPassword(codigo, newPassword) {
  return apiPatchJson(`/api/v1/admin/lojas/${encodeURIComponent(codigo)}/senha`, { newPassword });
}

/**
 * Registra log de cópia e devolve texto para a área de transferência.
 * @param {string} codigo
 * @param {{ passwordOverride?: string }} [opts]
 */
export function copyLojaCredentials(codigo, opts = {}) {
  return apiPostJson(`/api/v1/admin/lojas/${encodeURIComponent(codigo)}/credenciais/copiar`, {
    passwordOverride: opts.passwordOverride || ''
  });
}

/**
 * @param {string} codigo
 */
export function fetchLojaAcesso(codigo) {
  return apiFetch(`/api/v1/admin/lojas/${encodeURIComponent(codigo)}/acesso`);
}

/**
 * @param {string} codigo
 * @param {string} userId
 */
/**
 * @param {string} codigo
 * @param {object} payload
 */
export function createLojaFuncionario(codigo, payload) {
  return apiPostJson(`/api/v1/admin/lojas/${encodeURIComponent(codigo)}/funcionarios`, payload);
}

export function copyFuncionarioCredentials(codigo, userId) {
  return apiPostJson(
    `/api/v1/admin/lojas/${encodeURIComponent(codigo)}/funcionarios/${encodeURIComponent(userId)}/credenciais/copiar`,
    {}
  );
}

export function fetchAdminUsers() {
  return apiFetch('/api/v1/admin/users');
}

export function createAdminUser(payload) {
  return apiPostJson('/api/v1/admin/users', payload);
}

export function updateAdminUser(id, payload) {
  return apiPatchJson(`/api/v1/admin/users/${encodeURIComponent(id)}`, payload);
}

export function resetAdminUserPassword(id, newPassword) {
  return apiPostJson(`/api/v1/admin/users/${encodeURIComponent(id)}/reset-password`, { newPassword });
}
