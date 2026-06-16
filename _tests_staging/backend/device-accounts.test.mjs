/**
 * Cofre local de contas — chave por login + loja.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildAccountId } from '../../src/utils/deviceAccounts.js';

describe('buildAccountId', () => {
  it('mesmo login em lojas diferentes gera ids distintos', () => {
    const a = buildAccountId('12345678000190', '488');
    const b = buildAccountId('12345678000190', '1157');
    assert.notEqual(a, b);
    assert.match(a, /::488$/);
    assert.match(b, /::1157$/);
  });

  it('atendente com e-mail sem refCodigo usa só login', () => {
    assert.equal(buildAccountId('maria@loja.com', ''), 'maria@loja.com');
  });

  it('atendente com e-mail e loja diferencia contas', () => {
    assert.equal(buildAccountId('maria@loja.com', '488'), 'maria@loja.com::488');
  });
});
