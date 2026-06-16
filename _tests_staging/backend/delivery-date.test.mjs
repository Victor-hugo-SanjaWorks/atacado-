import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidDeliveryDate,
  listUpcomingDeliveryDates,
  formatDeliveryDateLabel,
  normalizeDateKey
} from '../../shared/delivery-date.util.mjs';

const weekdays = {
  segunda: true,
  terca: true,
  quarta: true,
  quinta: true,
  sexta: true,
  sabado: false,
  observacao: ''
};

describe('delivery-date.util', () => {
  it('lista apenas dias habilitados', () => {
    const opts = listUpcomingDeliveryDates(weekdays, new Date('2026-06-01T12:00:00-03:00'), {
      maxDays: 14,
      limit: 5
    });
    assert.ok(opts.length > 0);
    for (const o of opts) {
      assert.ok(isValidDeliveryDate(weekdays, o.date));
      assert.ok(!o.label.includes('Sábado') && !o.label.includes('Domingo'));
    }
  });

  it('formata label pt-BR', () => {
    const label = formatDeliveryDateLabel('2026-06-03');
    assert.match(label, /\d{2}\/\d{2}\/\d{4}/);
  });

  it('normaliza Date do node-pg para YYYY-MM-DD', () => {
    const pgDate = new Date('2026-06-18T00:00:00.000Z');
    assert.equal(normalizeDateKey(pgDate), '2026-06-18');
    assert.equal(normalizeDateKey('2026-06-18'), '2026-06-18');
    assert.equal(normalizeDateKey(null), null);
  });
});
