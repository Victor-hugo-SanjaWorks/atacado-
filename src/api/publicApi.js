/**
 * Status público do app (sem sessão) — usado para tela de manutenção.
 */
import { apiFetch } from './http.js';

/**
 * @returns {Promise<{ accessLocked: boolean, message: string|null }>}
 */
export function fetchAppStatus() {
  return apiFetch('/api/v1/public/app-status');
}
