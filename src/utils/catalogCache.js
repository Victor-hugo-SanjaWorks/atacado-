/**
 * Cache do catálogo no sessionStorage — exibe na hora e atualiza em segundo plano.
 */
const PREFIX = 'atacado_catalog_v1';
const TTL_MS = 5 * 60 * 1000;

/**
 * @returns {object[]|null}
 */
export function readCatalogCache() {
  try {
    const raw = sessionStorage.getItem(PREFIX);
    if (!raw) return null;
    const { at, products } = JSON.parse(raw);
    if (!Array.isArray(products) || Date.now() - at > TTL_MS) return null;
    return products;
  } catch {
    return null;
  }
}

/**
 * @param {object[]} products
 */
export function writeCatalogCache(products) {
  try {
    sessionStorage.setItem(PREFIX, JSON.stringify({ at: Date.now(), products }));
  } catch {
    /* quota / modo privado */
  }
}

export function clearCatalogCache() {
  try {
    sessionStorage.removeItem(PREFIX);
  } catch {
    /* ignore */
  }
}
