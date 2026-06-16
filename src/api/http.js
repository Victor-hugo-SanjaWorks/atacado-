/**
 * Cliente HTTP central — cookie httpOnly, timeout e mensagens claras em falha de rede.
 */
const JSON_HDR = { 'Content-Type': 'application/json' };
const DEFAULT_TIMEOUT_MS = 45000;
const GET_TIMEOUT_MS = 20000;

/** @type {Map<string, Promise<unknown>>} */
const inflightGet = new Map();

/**
 * @param {string} path
 * @param {RequestInit} init
 */
async function apiFetchInner(path, init) {
  const controller = new AbortController();
  const method = String(init.method || 'GET').toUpperCase();
  const timeoutMs = init.timeoutMs ?? (method === 'GET' ? GET_TIMEOUT_MS : DEFAULT_TIMEOUT_MS);
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const hasJsonBody = init.body != null && init.body !== '';
  const headers = { ...(init.headers || {}) };
  if (hasJsonBody) {
    Object.assign(headers, JSON_HDR);
  }

  const merged = {
    ...init,
    credentials: 'include',
    signal: controller.signal,
    headers
  };
  delete merged.timeoutMs;

  let res;
  try {
    res = await fetch(path, merged);
  } catch (e) {
    clearTimeout(timer);
    if (e instanceof Error && e.name === 'AbortError') {
      const err = new Error('O servidor demorou para responder. Tente novamente.');
      // @ts-ignore
      err.code = 'TIMEOUT';
      throw err;
    }
    const err = new Error(
      e instanceof TypeError ? 'Sem conexão com o servidor. Confira sua internet.' : 'Falha de comunicação com o servidor.'
    );
    // @ts-ignore
    err.code = 'NETWORK';
    // @ts-ignore
    err.cause = e;
    throw err;
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  let body = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = { raw: text };
    }
  }

  if (!res.ok) {
    const msg = resolveApiErrorMessage(body, res.status);
    const err = new Error(msg);
    // @ts-ignore
    err.status = res.status;
    // @ts-ignore
    err.body = body;
    throw err;
  }
  return body;
}

/**
 * @param {string} path
 * @param {RequestInit} [init]
 */
export async function apiFetch(path, init = {}) {
  const method = String(init.method || 'GET').toUpperCase();
  if (method !== 'GET') {
    return apiFetchInner(path, init);
  }

  const key = path;
  const existing = inflightGet.get(key);
  if (existing) return existing;

  const promise = apiFetchInner(path, init).finally(() => {
    inflightGet.delete(key);
  });
  inflightGet.set(key, promise);
  return promise;
}

/**
 * Fastify às vezes manda error genérico ("Bad Request") e o detalhe em message.
 * @param {Record<string, unknown> | null} body
 * @param {number} status
 */
function resolveApiErrorMessage(body, status) {
  const generic = new Set(['Bad Request', 'Internal Server Error', 'Erro na API']);
  const errField = body && typeof body.error === 'string' ? body.error.trim() : '';
  const msgField = body && typeof body.message === 'string' ? body.message.trim() : '';
  if (msgField && (!errField || generic.has(errField))) return msgField;
  if (errField) return errField;
  return friendlyHttpStatus(status) || 'Erro na API';
}

/**
 * @param {number} status
 */
function friendlyHttpStatus(status) {
  if (status === 502 || status === 503 || status === 504) {
    return 'Servidor temporariamente indisponível. Tente de novo em instantes.';
  }
  if (status >= 500) return 'Erro interno no servidor.';
  return '';
}

/**
 * @param {string} path
 * @param {object} json
 * @param {RequestInit} [init]
 */
export function apiPostJson(path, json, init = {}) {
  return apiFetch(path, { ...init, method: 'POST', body: JSON.stringify(json) });
}

/**
 * @param {string} path
 * @param {object} json
 * @param {RequestInit} [init]
 */
export function apiPutJson(path, json, init = {}) {
  return apiFetch(path, { ...init, method: 'PUT', body: JSON.stringify(json) });
}

/**
 * @param {string} path
 * @param {object} json
 * @param {RequestInit} [init]
 */
export function apiPatchJson(path, json, init = {}) {
  return apiFetch(path, { ...init, method: 'PATCH', body: JSON.stringify(json) });
}

/**
 * @param {string} path
 * @param {RequestInit} [init]
 */
export function apiDelete(path, init = {}) {
  return apiFetch(path, { ...init, method: 'DELETE' });
}
