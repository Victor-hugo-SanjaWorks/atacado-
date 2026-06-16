/**
 * Classificação de login comprador e utilitários — entradas ambíguas e vazias.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { classifyBuyerLogin } from '../../backend/src/utils/login-ident.util.js';
import { normalizePhoneDigits } from '../../backend/src/utils/phone.util.js';
import { normalizeCnpjDigits, isValidCnpj } from '../../backend/src/utils/cnpj.util.js';
import { normalizeEmail, isValidEmail } from '../../backend/src/utils/email.util.js';
import * as pwd from '../../backend/src/utils/password.util.js';
import { jwtExpiresToMaxAgeSeconds } from '../../backend/src/utils/session.util.js';
import { benchSync, assertUnderMs } from './_helpers/bench.mjs';

describe('classifyBuyerLogin', () => {
  it('14 dígitos → cnpj', () => {
    assert.equal(classifyBuyerLogin('12.345.678/0001-90'), 'cnpj');
  });

  it('10+ dígitos (não 14) → phone', () => {
    assert.equal(classifyBuyerLogin('(11) 98888-7777'), 'phone');
  });

  it('código alfanumérico → codigo', () => {
    assert.equal(classifyBuyerLogin('Loja-488'), 'codigo');
  });

  it('vazio → null', () => {
    assert.equal(classifyBuyerLogin(''), null);
    assert.equal(classifyBuyerLogin('   '), null);
  });
});

describe('normalização redundante', () => {
  it('telefone remove não-dígitos', () => {
    assert.equal(normalizePhoneDigits('+55 (11) 9 8888-7777'), '5511988887777');
  });

  it('cnpj só dígitos', () => {
    assert.equal(normalizeCnpjDigits('12.345.678/0001-90'), '12345678000190');
  });

  it('e-mail trim + lower', () => {
    assert.equal(normalizeEmail('  User@Mail.COM '), 'user@mail.com');
  });
});

describe('validação defensiva', () => {
  it('isValidEmail rejeita sem @', () => {
    assert.equal(isValidEmail('foo'), false);
    assert.equal(isValidEmail('a@b.co'), true);
  });

  it('isValidCnpj rejeita sequência repetida', () => {
    assert.equal(isValidCnpj('11111111111111'), false);
  });
});

describe('password.util', () => {
  it('hash e verify são consistentes', async () => {
    const hash = await pwd.hashPassword('senha-teste-123');
    assert.ok(await pwd.verifyPassword('senha-teste-123', hash));
    assert.equal(await pwd.verifyPassword('errada', hash), false);
  });

  it('verify com hash inválido não lança', async () => {
    assert.equal(await pwd.verifyPassword('x', 'not-a-bcrypt-hash'), false);
  });
});

describe('jwtExpiresToMaxAgeSeconds', () => {
  it('aceita sufixos d/h/m/s e número em segundos', () => {
    assert.equal(jwtExpiresToMaxAgeSeconds('7d'), 7 * 86400);
    assert.equal(jwtExpiresToMaxAgeSeconds('12h'), 12 * 3600);
    assert.equal(jwtExpiresToMaxAgeSeconds('3600s'), 3600);
    assert.equal(jwtExpiresToMaxAgeSeconds(3600), 3600);
  });

  it('classifyBuyerLogin é rápido', () => {
    const avg = benchSync(() => classifyBuyerLogin('11988887777'), 3000);
    assertUnderMs(avg, 0.02, 'classifyBuyerLogin');
  });
});
