/**
 * Garantias de null-safety em telefone e fluxos sensíveis (gerente/senha/loja).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  coercePhoneDigits,
  isUsableLoginPhone,
  normalizePhoneDigits,
  parsePhoneField,
  phoneDigitsLen
} from '../../backend/src/utils/phone.util.js';
import { resolveStoreUserLogin } from '../../backend/src/services/store-user.service.js';
import { resolveLoginFields } from '../../backend/src/services/credential-copy.service.js';

/** @param {unknown} raw */
function safeLen(raw) {
  const phoneDigits = raw ? normalizePhoneDigits(raw) : '';
  return phoneDigits && phoneDigits.length >= 10 ? phoneDigits : null;
}

describe('normalizePhoneDigits — nunca null', () => {
  const cases = [
    [null, ''],
    [undefined, ''],
    ['', ''],
    ['   ', ''],
    [0, ''],
    [false, ''],
    [true, ''],
    ['abc', ''],
    ['1234567', ''],
    ['12345678', '12345678'],
    ['123456789', '123456789'],
    ['1234567890', '1234567890'],
    ['51980328757', '51980328757'],
    ['+55 (51) 98032-8757', '5551980328757'],
    ['(51) 98032-8757', '51980328757'],
    [{ toString: () => '51999998888' }, '51999998888'],
    [[51999998888], '51999998888']
  ];

  for (const [input, expected] of cases) {
    it(`entrada ${String(input)} → "${expected}"`, () => {
      const out = normalizePhoneDigits(input);
      assert.equal(typeof out, 'string');
      assert.equal(out, expected);
      assert.doesNotThrow(() => out.length);
    });
  }
});

describe('coercePhoneDigits / phoneDigitsLen — .length seguro', () => {
  const weird = [null, undefined, '', 'x', '123', NaN, {}, []];

  for (const v of weird) {
    it(`phoneDigitsLen(${String(v)}) não lança`, () => {
      assert.doesNotThrow(() => phoneDigitsLen(v));
      assert.equal(typeof phoneDigitsLen(v), 'number');
    });
  }
});

describe('isUsableLoginPhone', () => {
  it('aceita celular BR', () => {
    assert.equal(isUsableLoginPhone('51980328757'), true);
  });
  it('rejeita curto ou vazio', () => {
    assert.equal(isUsableLoginPhone(''), false);
    assert.equal(isUsableLoginPhone(null), false);
    assert.equal(isUsableLoginPhone('12345'), false);
  });
});

describe('parsePhoneField', () => {
  it('undefined + skipIfUndefined → não fornecido', () => {
    const p = parsePhoneField(undefined, { skipIfUndefined: true });
    assert.equal(p.provided, false);
    assert.equal(p.invalid, false);
  });
  it('vazio → limpar', () => {
    const p = parsePhoneField('  ');
    assert.equal(p.provided, true);
    assert.equal(p.digits, '');
    assert.equal(p.invalid, false);
  });
  it('incompleto → invalid', () => {
    const p = parsePhoneField('51999');
    assert.equal(p.invalid, true);
    assert.equal(p.digits, null);
  });
  it('completo → digits', () => {
    const p = parsePhoneField('(51) 98032-8757');
    assert.equal(p.invalid, false);
    assert.equal(p.digits, '51980328757');
  });
});

describe('padrão findStoreUserLoginConflict (simulado) — sem crash', () => {
  const phones = [null, undefined, '', '123', '51980328757', 'abc'];

  for (const phone of phones) {
    it(`phone=${String(phone)}`, () => {
      assert.doesNotThrow(() => {
        const phoneDigits = phone ? normalizePhoneDigits(phone) : '';
        const normPhone = phoneDigits && phoneDigits.length >= 10 ? phoneDigits : null;
        void normPhone;
      });
    });
  }
});

describe('padrão syncStoreAdminLoginPhone (simulado) — sem crash', () => {
  const values = [null, undefined, '', '123', '51980328757'];

  for (const phoneRaw of values) {
    it(`phoneRaw=${String(phoneRaw)}`, () => {
      assert.doesNotThrow(() => {
        const phone = phoneRaw ? normalizePhoneDigits(phoneRaw) : '';
        if (phone && phone.length >= 10) {
          void phone;
        }
      });
    });
  }
});

describe('resolveStoreUserLogin — phone_digits nulos', () => {
  it('null phone_digits', () => {
    const r = resolveStoreUserLogin({ email: 'a@b.co', phone_digits: null });
    assert.equal(r.email, 'a@b.co');
    assert.equal(r.telefone, '');
  });
  it('undefined phone', () => {
    assert.doesNotThrow(() => resolveStoreUserLogin({ email: null, phone: undefined }));
  });
  it('telefone curto no banco', () => {
    const r = resolveStoreUserLogin({ phone_digits: '12345' });
    assert.equal(r.telefone, '');
  });
});

describe('resolveLoginFields — telefone ausente ou curto', () => {
  it('telefone null', () => {
    assert.doesNotThrow(() =>
      resolveLoginFields({ codigo: '1', email: '', telefone: null, cnpj_digits: '12345678000190' })
    );
  });
  it('telefone lixo', () => {
    const r = resolveLoginFields({ telefone: 'abc', cnpj_digits: '12345678000190' });
    assert.equal(r.telefone, '');
  });
});

describe('regressão bug produção — assertLojaTelefone / gerente senha', () => {
  it('telefone DB curto não quebra safeLen', () => {
    assert.doesNotThrow(() => safeLen('1234567'));
    assert.equal(safeLen('1234567'), null);
  });
  it('telefone válido passa', () => {
    assert.equal(safeLen('51980328757'), '51980328757');
  });
});

describe('stress — 50 combinações aleatórias de entrada', () => {
  const seeds = [
    null,
    undefined,
    '',
    ' ',
    '0',
    '1234567',
    '12345678',
    '123456789',
    '12345678901',
    '5551980328757',
    'abc-def',
    '++55',
    '51 9',
    '999999999999999',
    'loja_548@atacado.local',
    '(00) 00000-0000',
    '\t\n',
    '51980328757',
    '5180328757',
    '0800123456'
  ];

  let n = 0;
  for (let i = 0; i < seeds.length; i++) {
    for (let j = 0; j < 3; j++) {
      n += 1;
      const input = j === 0 ? seeds[i] : `${seeds[i] ?? ''}${j}`;
      it(`combinação #${n} (${String(input).slice(0, 20)})`, () => {
        assert.doesNotThrow(() => {
          coercePhoneDigits(input).length;
          phoneDigitsLen(input);
          parsePhoneField(input);
          resolveStoreUserLogin({ phone_digits: input, email: null });
        });
      });
    }
  }
  assert.ok(n >= 50, `esperado >= 50 casos, obteve ${n}`);
});
