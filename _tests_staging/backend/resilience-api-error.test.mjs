/**
 * Mensagens de erro amigáveis — rede, timeout e hint ao administrador.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatApiError } from '../../src/utils/apiError.js';

const ADMIN_SNIPPET = 'administrador do sistema';

describe('formatApiError', () => {
  it('acrescenta hint do administrador em erros genéricos', () => {
    const msg = formatApiError(new Error('Pedido inválido'), 'Falha.');
    assert.match(msg, /Pedido inválido/);
    assert.match(msg, new RegExp(ADMIN_SNIPPET, 'i'));
  });

  it('não duplica hint se a mensagem já menciona administrador', () => {
    const msg = formatApiError(
      new Error('Peça ao administrador para cadastrar sua loja.'),
      'Falha.'
    );
    assert.equal((msg.match(/administrador/gi) || []).length, 1);
  });

  it('mapeia Failed to fetch para mensagem de conexão', () => {
    const msg = formatApiError(new Error('Failed to fetch'), 'Falha.');
    assert.match(msg, /conexão|servidor/i);
    assert.match(msg, new RegExp(ADMIN_SNIPPET, 'i'));
  });

  it('mapeia AbortError (timeout)', () => {
    const err = new Error('aborted');
    err.name = 'AbortError';
    const msg = formatApiError(err, 'Falha.');
    assert.match(msg, /demorou|instantes/i);
  });

  it('mapeia TypeError de rede', () => {
    const err = new TypeError('fetch failed');
    const msg = formatApiError(err, 'Falha.');
    assert.match(msg, /conexão|internet/i);
  });

  it('suaviza Erro na API genérico', () => {
    const msg = formatApiError(new Error('Erro na API'), 'Falha.');
    assert.match(msg, /servidor apresentou um erro/i);
  });

  it('usa fallback para valores não-Error', () => {
    const msg = formatApiError(null, 'Operação cancelada.');
    assert.match(msg, /Operação cancelada/);
  });
});
