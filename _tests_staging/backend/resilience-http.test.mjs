/**
 * Cliente HTTP — timeout, rede e status 5xx com mensagens redundantes.
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as http from '../../src/api/http.js';

/** @type {typeof globalThis.fetch} */
let originalFetch;

before(() => {
  originalFetch = globalThis.fetch;
});

after(() => {
  globalThis.fetch = originalFetch;
});

describe('apiFetch — falhas de rede e gateway', () => {
  it('TypeError de rede vira mensagem clara', async () => {
    globalThis.fetch = async () => {
      throw new TypeError('Failed to fetch');
    };
    await assert.rejects(
      () => http.apiFetch('/api/v1/healthz'),
      (e) => {
        assert.ok(e instanceof Error);
        assert.match(e.message, /conexão|internet/i);
        // @ts-ignore
        assert.equal(e.code, 'NETWORK');
        return true;
      }
    );
  });

  it('502 sem corpo JSON usa mensagem amigável', async () => {
    globalThis.fetch = async () => new Response('', { status: 502 });
    await assert.rejects(
      () => http.apiFetch('/api/v1/x'),
      (e) => {
        assert.match(e.message, /indisponível|servidor/i);
        // @ts-ignore
        assert.equal(e.status, 502);
        return true;
      }
    );
  });

  it('401 usa error do JSON quando presente', async () => {
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ error: 'Login ou senha incorretos.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    await assert.rejects(
      () => http.apiFetch('/api/v1/auth/admin/login', { method: 'POST', body: '{}' }),
      (e) => {
        assert.equal(e.message, 'Login ou senha incorretos.');
        return true;
      }
    );
  });

  it('resposta não-JSON não quebra o parser', async () => {
    globalThis.fetch = async () => new Response('<html>502</html>', { status: 503 });
    await assert.rejects(
      () => http.apiFetch('/api/v1/x'),
      (e) => {
        assert.match(e.message, /indisponível|503|servidor/i);
        return true;
      }
    );
  });

  it('usa body.message quando error é Bad Request genérico', async () => {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          statusCode: 400,
          code: 'FST_ERR_CTP_EMPTY_JSON_BODY',
          error: 'Bad Request',
          message: "Body cannot be empty when content-type is set to 'application/json'"
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    await assert.rejects(
      () => http.apiDelete('/api/v1/admin/orders/x'),
      (e) => {
        assert.match(e.message, /empty|application\/json/i);
        return true;
      }
    );
  });

  it('apiDelete não envia Content-Type sem body (Fastify rejeita JSON vazio)', async () => {
    /** @type {RequestInit | undefined} */
    let captured;
    globalThis.fetch = async (_url, init) => {
      captured = init;
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    };
    await http.apiDelete('/api/v1/admin/orders/test-id');
    const hdrs = /** @type {Record<string, string>} */ (captured?.headers || {});
    assert.equal(hdrs['Content-Type'], undefined);
    assert.equal(captured?.method, 'DELETE');
    assert.equal(captured?.body, undefined);
  });

  it('timeout via AbortController', async () => {
    globalThis.fetch = (_url, init) =>
      new Promise((resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const err = new Error('Aborted');
          err.name = 'AbortError';
          reject(err);
        });
      });
    await assert.rejects(
      () => http.apiFetch('/api/v1/x', { timeoutMs: 5 }),
      (e) => {
        assert.match(e.message, /demorou/i);
        // @ts-ignore
        assert.equal(e.code, 'TIMEOUT');
        return true;
      }
    );
  });
});
