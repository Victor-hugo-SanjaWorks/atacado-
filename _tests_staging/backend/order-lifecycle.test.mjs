/**
 * Arquivar e apagar pedidos — unit + integração leve.
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { loadTestEnv, hasDatabase } from './_helpers/test-env.mjs';
import { normalizeArchiveComment } from '../../backend/src/services/order.service.js';

loadTestEnv();
const integration = hasDatabase();

describe('normalizeArchiveComment', () => {
  it('remove espaços nas pontas', () => {
    assert.equal(normalizeArchiveComment('  teste  '), 'teste');
    assert.equal(normalizeArchiveComment(''), '');
    assert.equal(normalizeArchiveComment(null), '');
  });
});

describe('pedidos archive/delete API', { skip: !integration }, () => {
  /** @type {import('fastify').FastifyInstance} */
  let app;
  let adminCookie = '';

  before(async () => {
    const { buildApp } = await import('../../backend/src/app.js');
    app = await buildApp();
    const login = process.env.SEED_ADMIN_EMAIL || 'admin@local.dev';
    const pass = process.env.SEED_ADMIN_PASSWORD || 'mudeessasenha';
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/admin/login',
      headers: { 'content-type': 'application/json' },
      payload: { login, password: pass }
    });
    assert.equal(res.statusCode, 200, res.body);
    const setCookie = res.headers['set-cookie'];
    adminCookie = Array.isArray(setCookie) ? setCookie.join('; ') : String(setCookie || '');
  });

  after(async () => {
    await app?.close();
  });

  it('arquivar pedido inexistente → 404', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/v1/admin/orders/00000000-0000-0000-0000-000000000099/archive',
      headers: { cookie: adminCookie, 'content-type': 'application/json' },
      payload: { comment: 'teste' }
    });
    assert.equal(res.statusCode, 404);
  });

  it('apagar pedido inexistente → 404', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: '/api/v1/admin/orders/00000000-0000-0000-0000-000000000099',
      headers: { cookie: adminCookie }
    });
    assert.equal(res.statusCode, 404);
  });

  it('apagar com Content-Type JSON sem body → 400 (regressão do cliente antigo)', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: '/api/v1/admin/orders/00000000-0000-0000-0000-000000000099',
      headers: { cookie: adminCookie, 'content-type': 'application/json' }
    });
    assert.equal(res.statusCode, 400);
    const body = JSON.parse(res.body);
    assert.match(body.message || body.error || '', /empty|Bad Request/i);
  });

  it('arquivar sem sessão → 401', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/v1/admin/orders/00000000-0000-0000-0000-000000000001/archive',
      headers: { 'content-type': 'application/json' },
      payload: { comment: 'x' }
    });
    assert.equal(res.statusCode, 401);
  });
});

describe('pedidos archive/delete API', { skip: integration }, () => {
  it('pulado — defina DATABASE_URL para integração', () => {
    assert.ok(true);
  });
});
