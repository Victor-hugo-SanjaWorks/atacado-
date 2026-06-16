/**
 * Smoke audit — endpoints interativos principais (admin + público).
 * Uso: docker compose exec api node scripts/audit-interactive-smoke.mjs
 */
import 'dotenv/config';
import { buildApp } from '../src/app.js';
import { getEnv } from '../src/config/env.js';
import fs from 'node:fs';

const LOG = '/root/.cursor/debug-86768c.log';
const SESSION = '86768c';

function auditLog(message, data = {}, hypothesisId = 'AUDIT') {
  const line = JSON.stringify({
    sessionId: SESSION,
    timestamp: Date.now(),
    location: 'audit-interactive-smoke.mjs',
    message,
    data,
    hypothesisId,
    runId: 'audit-smoke'
  });
  try {
    fs.appendFileSync(LOG, `${line}\n`);
  } catch {
    /* ignore */
  }
  console.log(`[audit] ${message}`, data.ok === false ? data : '');
}

const app = await buildApp();
const { SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = getEnv();

/** @type {{ name: string, ok: boolean, detail?: string }[]} */
const results = [];

function record(name, ok, detail = '') {
  results.push({ name, ok, detail });
  auditLog(name, { ok, detail }, ok ? 'OK' : 'FAIL');
}

try {
  const hz = await app.inject({ method: 'GET', url: '/healthz' });
  record('GET /healthz', hz.statusCode === 200, `status=${hz.statusCode}`);

  const meGuest = await app.inject({ method: 'GET', url: '/api/v1/auth/me' });
  record('GET /auth/me (sem cookie)', meGuest.statusCode === 200, `role=${JSON.parse(meGuest.body).role ?? 'null'}`);

  const adminBad = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/admin/login',
    headers: { 'content-type': 'application/json' },
    payload: { login: 'Admin', password: '__wrong__' }
  });
  record('POST /auth/admin/login (senha errada → 401)', adminBad.statusCode === 401);

  const adminOk = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/admin/login',
    headers: { 'content-type': 'application/json' },
    payload: { login: SEED_ADMIN_EMAIL, password: SEED_ADMIN_PASSWORD }
  });
  const adminCookie = adminOk.headers['set-cookie'];
  record('POST /auth/admin/login (admin real)', adminOk.statusCode === 200 && Boolean(adminCookie), `status=${adminOk.statusCode}`);

  if (adminCookie) {
    const cookie = Array.isArray(adminCookie) ? adminCookie.join('; ') : adminCookie;

    const clientes = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/ref/clientes',
      headers: { cookie }
    });
    const clientesBody = JSON.parse(clientes.body || '{}');
    record(
      'GET /admin/ref/clientes',
      clientes.statusCode === 200 && Array.isArray(clientesBody.items),
      `count=${clientesBody.items?.length ?? 0}`
    );

    const empenhos = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/ref/empenhos',
      headers: { cookie }
    });
    record('GET /admin/ref/empenhos', empenhos.statusCode === 200, `status=${empenhos.statusCode}`);

    const orders = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/orders?limit=5',
      headers: { cookie }
    });
    record('GET /admin/orders', orders.statusCode === 200, `status=${orders.statusCode}`);

    const codigo = clientesBody.items?.[0]?.codigo;
    if (codigo) {
      const acesso = await app.inject({
        method: 'GET',
        url: `/api/v1/admin/lojas/${encodeURIComponent(codigo)}/acesso`,
        headers: { cookie }
      });
      record('GET /admin/lojas/:codigo/acesso', acesso.statusCode === 200, `codigo=${codigo} status=${acesso.statusCode}`);
    } else {
      record('GET /admin/lojas/:codigo/acesso', false, 'sem lojas no cadastro');
    }
  }

  const compradorBad = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/comprador/login',
    headers: { 'content-type': 'application/json' },
    payload: { login: '00000000000000', password: 'wrong' }
  });
  record('POST /auth/comprador/login (CNPJ inválido → 401)', compradorBad.statusCode === 401);

  const compradorCodigo = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/comprador/login',
    headers: { 'content-type': 'application/json' },
    payload: { login: '548', password: 'teste123' }
  });
  const codigoBody = JSON.parse(compradorCodigo.body || '{}');
  record(
    'POST /auth/comprador/login (código loja → rejeitado gerente CNPJ)',
    compradorCodigo.statusCode === 401 && /CNPJ/i.test(codigoBody.error || ''),
    `status=${compradorCodigo.statusCode} err=${codigoBody.error?.slice(0, 60)}`
  );

  const catalogGuest = await app.inject({ method: 'GET', url: '/api/v1/buyer/catalog' });
  record('GET /buyer/catalog (sem sessão → 401)', catalogGuest.statusCode === 401);

  const missing = await app.inject({ method: 'GET', url: '/api/v1/rota-inexistente' });
  record('GET rota inexistente → 404', missing.statusCode === 404);
} finally {
  await app.close();
}

const failed = results.filter((r) => !r.ok);
auditLog('AUDIT_SUMMARY', {
  total: results.length,
  passed: results.length - failed.length,
  failed: failed.length,
  failures: failed.map((f) => f.name)
});

console.log('\n=== RESUMO AUDIT ===');
console.log(`Passou: ${results.length - failed.length}/${results.length}`);
if (failed.length) {
  console.log('Falhas:');
  for (const f of failed) console.log(`  - ${f.name}: ${f.detail}`);
  process.exit(1);
}
console.log('Todos os checks passaram.');
