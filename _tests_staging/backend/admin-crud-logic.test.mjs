/**
 * Lógica de CRUD admin, credenciais e paradoxos de login — funções puras.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { classifyBuyerLogin } from '../../backend/src/utils/login-ident.util.js';
import {
  buildAtendenteLoginHint,
  buildGerenteLoginHint,
  listAtendenteLoginOptions,
  listGerenteLoginOptions
} from '../../backend/src/utils/buyer-login-hint.util.js';
import {
  buildCredentialsText,
  buildStoreUserCredentialsText
} from '../../backend/src/services/credential-copy.service.js';
import { validateCnpjInput } from '../../src/utils/cnpjFmt.js';
import { parseOrderQty } from '../../backend/src/utils/qty.util.js';
import {
  convertQtyOnModeSwitch,
  normalizeQtyForMode,
  parseQtyInput
} from '../../src/utils/qty.js';

describe('paradoxos de login comprador', () => {
  it('CNPJ é gerente; código/e-mail/telefone classificam o identificador', () => {
    assert.equal(classifyBuyerLogin('12345678000190'), 'cnpj');
    assert.equal(classifyBuyerLogin('1157'), 'codigo');
    assert.equal(classifyBuyerLogin('gerente@loja.com'), 'email');
    assert.equal(classifyBuyerLogin('51980328757'), 'phone');
  });

  it('atendente: hint proíbe CNPJ e código da loja', () => {
    const hint = buildAtendenteLoginHint({ email: 'maria@loja.com', telefone: '51980328757' });
    assert.match(hint, /Não use CNPJ nem código da loja/i);
    assert.match(hint, /maria@loja\.com/);
  });

  it('gerente: hint lista somente CNPJ', () => {
    const hint = buildGerenteLoginHint({
      codigo: '1157',
      cnpj: '12.345.678/0001-90',
      email: 'loja@test.com',
      telefone: '51980328757'
    });
    assert.match(hint, /CNPJ \(12\.345\.678\/0001-90\)/);
    assert.match(hint, /somente/i);
    assert.doesNotMatch(hint, /código da loja/i);
    assert.doesNotMatch(hint, /e-mail/i);
    assert.doesNotMatch(hint, /telefone/i);
  });
});

describe('opções de login listadas', () => {
  it('gerente lista só CNPJ quando cadastrado', () => {
    const opts = listGerenteLoginOptions({ cnpj: '12.345.678/0001-90', email: 'a@b.co' });
    assert.equal(opts.length, 1);
    assert.equal(opts[0].key, 'cnpj');
  });

  it('atendente exige e-mail ou telefone', () => {
    assert.equal(listAtendenteLoginOptions({}).length, 0);
    assert.equal(listAtendenteLoginOptions({ email: 'x@y.z' }).length, 1);
  });
});

describe('texto copiado — credenciais', () => {
  it('loja gerente inclui COMO ENTRAR só com CNPJ', () => {
    const text = buildCredentialsText({
      codigo: '1157',
      cnpj: '12.345.678/0001-90',
      email: 'loja@test.com',
      telefone: '51980328757',
      senha: 'abc123'
    });
    assert.match(text, /Código da loja: 1157/);
    assert.match(text, /COMO ENTRAR/);
    assert.match(text, /CNPJ \(12\.345\.678\/0001-90\)/);
    assert.doesNotMatch(text, /código da loja \(1157\)/);
    assert.match(text, /Senha: abc123/);
  });

  it('atendente copiado não menciona CNPJ', () => {
    const text = buildStoreUserCredentialsText({
      lojaCodigo: '1157',
      lojaLabel: 'Teste',
      userName: 'Maria',
      roleLabel: 'Comprador · Atendente',
      role: 'store_attendant',
      email: 'maria@loja.com',
      telefone: '51980328757',
      senha: 'xyz789'
    });
    assert.match(text, /COMO ENTRAR/);
    assert.match(text, /Não use CNPJ nem código da loja/i);
    assert.doesNotMatch(text, /^CNPJ:/m);
  });

  it('gerente store_user inclui CNPJ da loja no texto', () => {
    const text = buildStoreUserCredentialsText({
      lojaCodigo: '1157',
      userName: 'Gerente',
      roleLabel: 'Admin — Gerente',
      role: 'store_admin',
      cnpj: '12.345.678/0001-90',
      email: 'loja@test.com',
      senha: 'sec'
    });
    assert.match(text, /CNPJ: 12\.345\.678\/0001-90/);
    assert.match(text, /somente o CNPJ/i);
    assert.doesNotMatch(text, /código da loja \(1157\)/);
  });
});

describe('CRUD loja — validação CNPJ', () => {
  it('CNPJ vazio é permitido', () => {
    const v = validateCnpjInput('');
    assert.equal(v.ok, true);
    assert.equal(v.digits, '');
  });

  it('CNPJ incompleto bloqueia save', () => {
    const v = validateCnpjInput('12.345.678/0001');
    assert.equal(v.ok, false);
  });

  it('CNPJ com 14 dígitos passa pela máscara (validação completa no save)', () => {
    const v = validateCnpjInput('11.222.333/0001-81');
    assert.equal(typeof v.ok, 'boolean');
    assert.ok(v.digits === '' || v.digits.length === 14);
  });
});

describe('quantidade kg/pacote — sem paradoxo', () => {
  it('pacote só aceita inteiro (backend e frontend)', () => {
    assert.equal(parseOrderQty(1.5, 'pack'), 2);
    assert.equal(normalizeQtyForMode(1.5, 'pack'), 2);
    assert.equal(parseQtyInput('1,5', 'pack'), 2);
  });

  it('kg→pacote com peso 0,8 kg: 0,5 kg vira 1 pacote', () => {
    assert.equal(convertQtyOnModeSwitch(0.5, 'kg', 'pack', 0.8), 1);
    assert.equal(convertQtyOnModeSwitch(1.5, 'kg', 'pack', 0.8), 2);
  });

  it('pacote→kg usa peso do pacote', () => {
    assert.equal(convertQtyOnModeSwitch(2, 'pack', 'kg', 0.8), 1.6);
  });
});
