/**
 * Teste rápido para validar correção de conversão de peso com packWeightKg
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mapItemPurchaseRow } from '../../backend/shared/pedido-modelo-export.mjs';

describe('Correção de Peso com packWeightKg', () => {
  it('2 pacotes de 0.8 kg = 1.6 kg total', () => {
    const item = {
      id: '1',
      name: 'Produto teste',
      mode: 'pack',
      qty: 2,
      unitLabel: 'cx',
      unitPrice: 2.4,
      subtotal: 4.8,
      packWeightKg: 0.8
    };
    const row = mapItemPurchaseRow(item, 3.0); // priceKg não deve ser usado se packWeightKg existir
    assert.equal(row.pesoTotal, '1,6');
    assert.equal(row.pesoPorPacote, '0,8');
  });

  it('2 pacotes de 1.2 kg = 2.4 kg total', () => {
    const item = {
      id: '2',
      name: 'Outro produto',
      mode: 'pack',
      qty: 2,
      unitLabel: 'cx',
      unitPrice: 3.0,
      subtotal: 7.2,
      packWeightKg: 1.2
    };
    const row = mapItemPurchaseRow(item, 3.0); // priceKg não deve ser usado se packWeightKg existir
    assert.equal(row.pesoTotal, '2,4');
    assert.equal(row.pesoPorPacote, '1,2');
  });

  it('Fallback para cálculo por preço se packWeightKg não disponível', () => {
    const item = {
      id: '3',
      name: 'Produto sem peso',
      mode: 'pack',
      qty: 2,
      unitLabel: 'cx',
      unitPrice: 3.0,
      subtotal: 6.0,
      packWeightKg: null
    };
    const row = mapItemPurchaseRow(item, 2.0); // R$ 2.00 por kg
    // 6.0 / 2.0 = 3.0 kg total; 3.0 / 2 = 1.5 kg por pacote
    assert.equal(row.pesoTotal, '3,0');
    assert.equal(row.pesoPorPacote, '1,5');
  });
});
