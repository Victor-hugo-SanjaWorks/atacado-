/**
 * Chamadas de autenticação — sessão vive em cookie httpOnly emitido pelo backend.
 */
import { apiFetch, apiPostJson } from './http.js';

/**
 * @returns {Promise<{ role: null|string, client?: object }>}
 */
export function fetchMe() {
  return apiFetch('/api/v1/auth/me', { cache: 'no-store' });
}

/**
 * Login comprador unificado.
 * Gerente: CNPJ + senha. Atendente: e-mail ou telefone + senha.
 * Atendente: e-mail ou telefone pessoal + senha.
 * @param {string} login
 * @param {string} password
 */
export function loginComprador(login, password) {
  return apiPostJson('/api/v1/auth/comprador/login', { login, password });
}

/**
 * @param {string} login
 * @param {string} password
 * @param {string} clienteCodigo
 */
export function selectCompradorLoja(login, password, clienteCodigo) {
  return apiPostJson('/api/v1/auth/comprador/selecionar', { login, password, clienteCodigo });
}

/**
 * @param {string} login Admin ou e-mail
 * @param {string} password
 */
export function loginAdmin(login, password) {
  return apiPostJson('/api/v1/auth/admin/login', { login, password });
}

/**
 * Encerra sessão no servidor (limpa cookie).
 */
export function logoutApi() {
  return apiFetch('/api/v1/auth/logout', { method: 'POST', body: '{}' });
}
