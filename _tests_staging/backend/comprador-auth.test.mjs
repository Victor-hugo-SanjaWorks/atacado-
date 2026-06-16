/**
 * Login comprador unificado + credenciais copiadas.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { classifyBuyerLogin } from '../../backend/src/utils/login-ident.util.js';
import {
  buildCredentialsText,
  buildStoreUserCredentialsText
} from '../../backend/src/services/credential-copy.service.js';

describe('classifyBuyerLogin', () => {
  it('detecta e-mail, CNPJ, telefone e código', () => {
    assert.equal(classifyBuyerLogin('a@b.com'), 'email');
    assert.equal(classifyBuyerLogin('12345678901234'), 'cnpj');
    assert.equal(classifyBuyerLogin('51980328757'), 'phone');
    assert.equal(classifyBuyerLogin('Loja42'), 'codigo');
  });
});

describe('buildCredentialsText', () => {
  it('sem CNPJ: COMO ENTRAR pede cadastro de CNPJ', () => {
    const text = buildCredentialsText({
      codigo: '488',
      telefone: '555180328757',
      senha: 'teste123'
    });
    assert.match(text, /Telefone: 555180328757/);
    assert.match(text, /Senha: teste123/);
    assert.match(text, /COMO ENTRAR/);
    assert.match(text, /cadastre o CNPJ/i);
    assert.doesNotMatch(text, /código da loja \(488\)/);
    assert.match(text, /E-mail: não cadastrado/i);
    assert.match(text, /CNPJ: não cadastrado/i);
  });

  it('com CNPJ: COMO ENTRAR lista somente CNPJ', () => {
    const text = buildCredentialsText({
      codigo: '1157',
      cnpj: '12.345.678/0001-90',
      telefone: '555180328757',
      senha: 'abc123'
    });
    assert.match(text, /CNPJ: 12\.345\.678\/0001-90/);
    assert.match(text, /COMO ENTRAR/);
    assert.match(text, /somente o CNPJ/i);
    assert.doesNotMatch(text, /código da loja \(1157\)/);
    assert.match(text, /E-mail: não cadastrado/i);
  });

  it('funcionário atendente: só e-mail e telefone', () => {
    const text = buildStoreUserCredentialsText({
      lojaCodigo: '1157',
      lojaLabel: 'Loja Teste',
      userName: 'Maria',
      roleLabel: 'Comprador · Atendente',
      role: 'store_attendant',
      email: 'maria@loja.com',
      senha: 'abc123'
    });
    assert.match(text, /Perfil: Comprador · Atendente/);
    assert.match(text, /Funcionário: Maria/);
    assert.match(text, /Não use CNPJ nem código da loja/i);
    assert.doesNotMatch(text, /^CNPJ:/m);
  });

  it('completo: não repete disclaimers desnecessários para campos preenchidos', () => {
    const text = buildCredentialsText({
      cnpj: '12.345.678/0001-90',
      email: 'loja@test.com',
      telefone: '555180328757',
      senha: 'abc123'
    });
    assert.match(text, /E-mail: loja@test.com/);
    assert.doesNotMatch(text, /E-mail: não cadastrado/i);
    assert.doesNotMatch(text, /CNPJ: não cadastrado/i);
  });
});
