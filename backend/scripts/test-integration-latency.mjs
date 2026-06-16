/**
 * Latência in-process — rode dentro do container API (tem DATABASE_URL).
 *   docker compose -f docker-compose.prod.yml exec api node scripts/test-integration-latency.mjs
 */
import assert from 'node:assert/strict';
import { buildApp } from '../src/app.js';

function percentile(samples, p) {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
}

const app = await buildApp();

try {
  const times = [];
  for (let i = 0; i < 30; i++) {
    const t0 = performance.now();
    const res = await app.inject({ method: 'GET', url: '/healthz' });
    times.push(performance.now() - t0);
    assert.equal(res.statusCode, 200);
  }
  const p50 = percentile(times, 0.5);
  const p95 = percentile(times, 0.95);
  assert.ok(p50 < 25, `healthz p50 ${p50.toFixed(1)}ms > 25ms`);
  assert.ok(p95 < 60, `healthz p95 ${p95.toFixed(1)}ms > 60ms`);
  console.log(`[ok] healthz p50=${p50.toFixed(1)}ms p95=${p95.toFixed(1)}ms`);

  const t0 = performance.now();
  const auth = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/admin/login',
    headers: { 'content-type': 'application/json' },
    payload: { login: 'Admin', password: '__invalid__' }
  });
  const authMs = performance.now() - t0;
  assert.equal(auth.statusCode, 401);
  assert.ok(authMs < 400, `auth 401 ${authMs.toFixed(0)}ms > 400ms`);
  console.log(`[ok] auth 401 em ${authMs.toFixed(0)}ms`);

  const missing = await app.inject({ method: 'GET', url: '/api/v1/rota-inexistente' });
  assert.equal(missing.statusCode, 404);
  console.log('[ok] 404 em rota inexistente');
} finally {
  await app.close();
}
