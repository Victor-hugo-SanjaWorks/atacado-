/**
 * Endpoints do comprador — catálogo filtrado por empenho no servidor.
 */
import { apiFetch, apiPatchJson, apiPostJson } from './http.js';

/**
 * @param {string} email
 */
export function updateBuyerEmail(email) {
  return apiPatchJson('/api/v1/buyer/profile/email', { email });
}

/**
 * @param {string} currentPassword
 * @param {string} newPassword
 */
export function changeBuyerPassword(currentPassword, newPassword) {
  return apiPatchJson('/api/v1/buyer/profile/password', { currentPassword, newPassword });
}

/**
 * @returns {Promise<{ products: object[] }>}
 */
export function fetchBuyerCatalog() {
  return apiFetch('/api/v1/buyer/catalog', { cache: 'no-store' });
}

/**
 * @returns {Promise<{ profile: object }>}
 */
export function fetchStoreProfile() {
  return apiFetch('/api/v1/buyer/store-profile', { cache: 'no-store' });
}

/**
 * @returns {Promise<{ options: { date: string, label: string }[], deliveryDays: object|null }>}
 */
export function fetchDeliveryOptions() {
  return apiFetch('/api/v1/buyer/delivery-options', { cache: 'no-store' });
}

/**
 * @param {object} payload
 * @param {'comprar'|'trocas'} payload.flowMode
 * @param {string} [payload.observation]
 * @param {'csv'|'xlsx'|'pdf'} [payload.exportFormat]
 * @param {string} [payload.deliveryDate] YYYY-MM-DD
 * @param {{ productId: string, mode: string, qty: number }[]} payload.items
 */
export function createBuyerOrder(payload) {
  return apiPostJson('/api/v1/buyer/orders', payload);
}

/**
 * @param {number} [limit]
 */
export function fetchBuyerOrders(limit = 50) {
  const q = limit ? `?limit=${encodeURIComponent(String(limit))}` : '';
  return apiFetch(`/api/v1/buyer/orders${q}`);
}

/**
 * @param {string} orderId
 */
export function fetchBuyerOrder(orderId) {
  return apiFetch(`/api/v1/buyer/orders/${encodeURIComponent(orderId)}`);
}

export function fetchStoreUsers() {
  return apiFetch('/api/v1/buyer/store-users');
}

export function createStoreUser(payload) {
  return apiPostJson('/api/v1/buyer/store-users', payload);
}

export function updateStoreUser(userId, payload) {
  return apiPatchJson(`/api/v1/buyer/store-users/${encodeURIComponent(userId)}`, payload);
}

export function resetStoreUserPassword(userId, newPassword) {
  return apiPostJson(`/api/v1/buyer/store-users/${encodeURIComponent(userId)}/reset-password`, { newPassword });
}
