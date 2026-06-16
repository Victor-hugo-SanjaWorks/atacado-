/**
 * Exportação no layout modelo de pedido.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildPedidoExportBuffer } from '../../backend/src/services/pedido-export.builder.js';
import { FORNECEDOR_NOME } from '../../shared/pedido-modelo-export.mjs';

const sample = {
  order: {
    id: '00000000-0000-0000-0000-000000000099',
    createdAt: '2026-05-06T12:54:17.436-03:00',
    flowMode: 'comprar',
    total: 176.64,
    observation: 'Urgente',
    items: [
      {
        id: '1054',
        name: 'Alface Americana Higienizado(a) picado',
        mode: 'pack',
        qty: 6,
        unitLabel: 'PACOTE',
        unitPrice: 13.82,
        subtotal: 82.94
      },
      {
        id: '224',
        name: 'Tomate Longa Vida Salada Higienizada-o',
        mode: 'pack',
        qty: 2,
        unitLabel: 'PACOTE',
        unitPrice: 26.97,
        subtotal: 53.94
      }
    ]
  },
  client: {
    fantasia: 'TD SERVS',
    razaoSocial: 'TD SERVS GASTRONOMICOS LTDA',
    empenhoId: '2522',
    empenhoLabel: 'Empenho 2522',
    refCodigo: '1674'
  }
};

describe('buildPedidoExportBuffer (modelo)', () => {
  it('gera CSV com cabeçalho FORNECEDOR e bloco de preparo', async () => {
    const { buffer, mimeType, ext } = await buildPedidoExportBuffer(sample, 'csv');
    assert.equal(ext, 'csv');
    assert.match(mimeType, /csv/);
    assert.equal(buffer[0], 0xef);
    const text = buffer.toString('utf8');
    assert.ok(text.includes(FORNECEDOR_NOME));
    assert.ok(text.includes('REQUISITANTE:'));
    assert.ok(text.includes('data_em_numero'));
    assert.ok(text.includes('codigo;descricao;produto;corte'));
    assert.ok(text.includes('Alface'));
    assert.match(text, /Total;("?)[\d,]+("?)/);
    assert.ok(text.includes('Observação do pedido:'));
    assert.ok(text.includes('Urgente'));
    const prepBlock = text.slice(text.indexOf('codigo;descricao;produto;corte'));
    const obsLineIdx = prepBlock.indexOf('Observação do pedido:');
    const firstPrepProductIdx = prepBlock.indexOf('1054;Alface Americana Higienizado');
    assert.ok(firstPrepProductIdx >= 0);
    assert.ok(obsLineIdx > firstPrepProductIdx, 'observação deve vir após linhas de produto');
    const firstPrepLine = prepBlock.slice(firstPrepProductIdx, prepBlock.indexOf('\n', firstPrepProductIdx));
    assert.ok(!firstPrepLine.includes('Urgente'), 'observação não deve estar na linha do primeiro produto');
  });

  it('gera XLSX não vazio', async () => {
    const { buffer, ext } = await buildPedidoExportBuffer(sample, 'xlsx');
    assert.equal(ext, 'xlsx');
    assert.ok(buffer.length > 100);
  });

  it('inclui entrega prevista no CSV quando deliveryDate vem como Date', async () => {
    const withDelivery = {
      ...sample,
      order: {
        ...sample.order,
        deliveryDate: new Date('2026-06-18T00:00:00.000Z')
      }
    };
    const { buffer } = await buildPedidoExportBuffer(withDelivery, 'csv');
    const text = buffer.toString('utf8');
    assert.ok(text.includes('Entrega prevista'));
    assert.ok(text.includes('18/06/2026'));
  });
});
