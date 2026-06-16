import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  convertQtyOnModeSwitch,
  normalizeQtyForMode,
  parseQtyInput,
  clampQty
} from '../../src/utils/qty.js';
import { parseOrderQty } from '../../backend/src/utils/qty.util.js';

describe('qty mode pack', () => {
  it('pacote só aceita inteiro', () => {
    assert.equal(normalizeQtyForMode(1.5, 'pack'), 2);
    assert.equal(parseQtyInput('1,5', 'pack'), 2);
    assert.equal(parseOrderQty(1.5, 'pack'), 2);
  });

  it('kg mantém decimais de 0,5', () => {
    assert.equal(parseQtyInput('0,5', 'kg'), 0.5);
    assert.equal(clampQty(0, 1, 'kg'), 0.5);
  });

  it('troca 0,5 kg → pacote 0,8 kg vira 1 pacote', () => {
    assert.equal(convertQtyOnModeSwitch(0.5, 'kg', 'pack', 0.8), 1);
  });

  it('troca 1 pacote → kg usa peso do pacote', () => {
    assert.equal(convertQtyOnModeSwitch(1, 'pack', 'kg', 0.8), 0.8);
  });
});
