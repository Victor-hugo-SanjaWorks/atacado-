/**
 * Cache em memória para respostas do comprador (polling / catálogo).
 */

/** @type {Map<string, { at: number, profile: object }>} */
export const storeProfileCache = new Map();
export const STORE_PROFILE_CACHE_MS = 10_000;

/** @type {Map<string, { at: number, products: object[] }>} */
export const catalogCacheByEmpenho = new Map();
export const CATALOG_CACHE_MS = 60_000;

export function invalidateStoreProfileCache() {
  storeProfileCache.clear();
}

export function invalidateCatalogCache() {
  catalogCacheByEmpenho.clear();
}

export function invalidateAllBuyerCaches() {
  invalidateStoreProfileCache();
  invalidateCatalogCache();
}
