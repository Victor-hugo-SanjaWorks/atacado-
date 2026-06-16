/**
 * Acesso ao perfil da loja (CNPJ, entregas) — sincronização em AuthContext.
 * @see AuthContext syncStoreProfile + polling STORE_PROFILE_POLL_MS
 */
import { useAuth } from '../context/AuthContext.jsx';

/** Intervalo usado pelo AuthContext (documentado para operação). */
/** Polling em aba visível — equilíbrio reatividade vs carga no servidor. */
export const STORE_PROFILE_POLL_MS = 25_000;

/**
 * @param {object|null} _fallback legado — ignorado; use client do AuthContext
 * @param {{ enabled?: boolean }} [_opts]
 */
export function useStoreProfile(_fallback, _opts = {}) {
  const { client, syncStoreProfile } = useAuth();
  return { profile: client, reload: syncStoreProfile };
}
