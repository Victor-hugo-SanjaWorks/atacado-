/**
 * Latência HTTP in-process (Fastify inject) — requer DATABASE_URL.
 * Rode: DATABASE_URL=postgresql://... npm run test:battery --prefix backend
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { loadTestEnv, hasDatabase } from '../backend/_helpers/test-env.mjs';
import { percentile, assertUnderMs } from '../backend/_helpers/bench.mjs';

loadTestEnv();

const integration = hasDatabase();

describe('latência API (integração)', { skip: !integration }, () => {
  /** @type {import('fastify').FastifyInstance} */
  let app;

  before(async () => {
    const { buildApp } = await import('../../backend/src/app.js'); // from repo root
    app = await buildApp();
  });

  after(async () => {
    await app?.close();
  });

  it('/healthz p50 < 25ms (30 requisições inject)', async () => {
    const times = [];
    for (let i = 0; i < 30; i++) {
      const t0 = performance.now();
      const res = await app.inject({ method: 'GET', url: '/healthz' });
      times.push(performance.now() - t0);
      assert.equal(res.statusCode, 200);
      const body = res.json();
      assert.equal(body.ok, true);
    }
    const p50 = percentile(times, 0.5);
    const p95 = percentile(times, 0.95);
    assertUnderMs(p50, 25, 'healthz p50');
    assertUnderMs(p95, 60, 'healthz p95');
  });

  it('login admin inválido responde rápido (< 400ms)', async () => {
    const t0 = performance.now();
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/admin/login',
      headers: { 'content-type': 'application/json' },
      payload: { login: 'Admin', password: '__senha_invalida_teste__' }
    });
    const elapsed = performance.now() - t0;
    assert.equal(res.statusCode, 401);
    assert.match(res.json().error || '', /incorretos/i);
    assertUnderMs(elapsed, 400, 'auth admin 401');
  });

  it('rota inexistente → 404 sem travar', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/nao-existe-xyz' });
    assert.equal(res.statusCode, 404);
  });
});

describe('latência API (integração)', { skip: integration }, () => {
  it('pulado — defina DATABASE_URL para rodar inject', () => {
    assert.ok(true);
  });
});
