import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { storeUserLoginConflictMessage } from '../../backend/src/services/store-user.service.js';

describe('storeUserLoginConflictMessage', () => {
  it('mensagem de e-mail cita loja e funcionário', () => {
    const msg = storeUserLoginConflictMessage(
      { name: 'Maria', loja_label: 'SUBWAY', ref_codigo: '488' },
      'email'
    );
    assert.match(msg, /Maria/);
    assert.match(msg, /SUBWAY/);
    assert.match(msg, /488/);
    assert.match(msg, /único/i);
  });

  it('mensagem de telefone cita loja', () => {
    const msg = storeUserLoginConflictMessage(
      { name: 'João', loja_label: 'Loja B', ref_codigo: '12' },
      'phone'
    );
    assert.match(msg, /telefone/i);
    assert.match(msg, /João/);
    assert.match(msg, /Loja B/);
  });
});
