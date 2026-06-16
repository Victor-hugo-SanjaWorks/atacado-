/**
 * Exportação comprador — layout modelo sem metadados de empenho.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { stripInternalRowsForBuyer } from '../../backend/src/services/pedido-export.builder.js';
import { buildPedidoModeloMatrix } from '../../shared/pedido-modelo-export.mjs';
import { matrixToCsv } from '../../backend/src/utils/spreadsheet-matrix.util.js';
import { benchSync, assertUnderMs } from './_helpers/bench.mjs';

const sample = {
  order: {
    id: 'ord-buyer-1',
    createdAt: '2026-05-26T12:00:00.000Z',
    flowMode: 'comprar',
    total: 99,
    observation: '',
    items: [{ id: '1', name: 'Cebola', mode: 'kg', qty: 2, unitLabel: 'kg', unitPrice: 49.5, subtotal: 99 }]
  },
  client: {
    fantasia: 'Loja Segura',
    razaoSocial: 'Loja Segura LTDA',
    empenhoId: '9999',
    empenhoLabel: 'Empenho secreto',
    refCodigo: '777'
  }
};

describe('stripInternalRowsForBuyer', () => {
  it('remove linhas com rótulos de contrato/empenho (legado)', () => {
    const matrix = [
      ['Cliente', 'Loja'],
      ['Cód. contrato:', '9999'],
      ['Produto', 'Cebola']
    ];
    const out = stripInternalRowsForBuyer(matrix);
    const flat = out.flat().join('|');
    assert.doesNotMatch(flat, /contrato/i);
    assert.match(flat, /Cebola/);
  });
});

describe('buildPedidoModeloMatrix hideContract (comprador)', () => {
  it('não inclui rótulo de empenho no CSV', () => {
    const matrix = buildPedidoModeloMatrix({ ...sample, hideContract: true });
    const csv = matrixToCsv(matrix);
    assert.match(csv, /Loja Segura/);
    assert.match(csv, /Cebola/);
    assert.doesNotMatch(csv, /Empenho secreto/i);
    assert.doesNotMatch(csv, /empenho/i);
  });

  it('gera matriz em tempo aceitável', () => {
    const avg = benchSync(() => buildPedidoModeloMatrix({ ...sample, hideContract: true }), 80);
    assertUnderMs(avg, 8, 'buildPedidoModeloMatrix');
  });
});
