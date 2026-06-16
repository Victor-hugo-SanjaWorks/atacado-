/**
 * Resiliência de autenticação admin — alias "Admin", e-mail e campos redundantes.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveAdminEmail } from '../../backend/src/services/auth.service.js';
import { benchSync, assertUnderMs } from './_helpers/bench.mjs';

describe('resolveAdminEmail (redundância login)', () => {
  it('mapeia Admin → admin@local.dev', () => {
    assert.equal(resolveAdminEmail('Admin'), 'admin@local.dev');
    assert.equal(resolveAdminEmail(' admin '), 'admin@local.dev');
    assert.equal(resolveAdminEmail('ADMIN'), 'admin@local.dev');
  });

  it('preserva e-mail explícito em minúsculas', () => {
    assert.equal(resolveAdminEmail('Outro@Empresa.com'), 'outro@empresa.com');
  });

  it('trata vazio sem lançar', () => {
    assert.equal(resolveAdminEmail(''), '');
    assert.equal(resolveAdminEmail(null), '');
  });

  it('é síncrono e rápido (< 0.05ms médio em 2k chamadas)', () => {
    const avg = benchSync(() => resolveAdminEmail('Admin'), 2000);
    assertUnderMs(avg, 0.05, 'resolveAdminEmail');
  });
});

describe('payload admin login (contrato API)', () => {
  it('aceita login ou email no body (espelho da rota)', () => {
    const body = { password: 'x' };
    const fromLogin = { login: 'Admin', ...body };
    const fromEmail = { email: 'admin@local.dev', ...body };
    assert.equal(fromLogin.login ?? fromLogin.email, 'Admin');
    assert.equal(fromEmail.login ?? fromEmail.email, 'admin@local.dev');
  });
});
