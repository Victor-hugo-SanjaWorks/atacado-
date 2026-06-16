import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLojasBaseline,
  findLojaDuplicateGroups,
  isLojaRowDirty,
  validateLojasSheet
} from '../../src/utils/lojaRowValidation.js';

describe('validateLojasSheet', () => {
  it('marca CNPJ duplicado nas duas lojas', () => {
    const rows = [
      { codigo: '1674', cnpj: '50.901.853/0002-53', fantasia: '', razaoSocial: 'A', telefone: '', email: '' },
      { codigo: '489', cnpj: '50.901.853/0002-53', fantasia: 'loja exemplo', razaoSocial: 'B', telefone: '', email: '' }
    ];
    const v = validateLojasSheet(rows, buildLojasBaseline(rows));
    assert.equal(v.hasErrors, true);
    assert.match(v.errors[0], /repetido/i);
    assert.equal(v.cells.get('1674::cnpj')?.status, 'error');
    assert.equal(v.cells.get('489::cnpj')?.status, 'error');
  });

  it('permite telefone duplicado entre lojas (contato, não é login do gerente)', () => {
    const rows = [
      { codigo: '1', telefone: '51980328757', fantasia: 'A', razaoSocial: '', cnpj: '', email: '' },
      { codigo: '2', telefone: '(51) 98032-8757', fantasia: 'B', razaoSocial: '', cnpj: '', email: '' }
    ];
    const groups = findLojaDuplicateGroups(rows);
    assert.equal(groups.length, 0);
  });

  it('detecta e-mail duplicado', () => {
    const rows = [
      { codigo: '10', email: 'loja@a.com', fantasia: '', razaoSocial: '', cnpj: '', telefone: '' },
      { codigo: '20', email: 'loja@a.com', fantasia: '', razaoSocial: '', cnpj: '', telefone: '' }
    ];
    const groups = findLojaDuplicateGroups(rows);
    assert.equal(groups[0].kind, 'email');
  });

  it('isLojaRowDirty ignora linhas iguais ao baseline', () => {
    const base = [{ codigo: '100', cnpj: '', fantasia: 'A', razaoSocial: 'X', telefone: '51999999999', email: '' }];
    const baseline = buildLojasBaseline(base);
    assert.equal(isLojaRowDirty(base[0], baseline), false);
    assert.equal(isLojaRowDirty({ ...base[0], telefone: '' }, baseline), true);
  });

  it('marca célula dirty quando difere do baseline', () => {
    const base = [{ codigo: '100', cnpj: '', fantasia: 'Antiga', razaoSocial: 'X', telefone: '', email: '' }];
    const baseline = buildLojasBaseline(base);
    const rows = [{ ...base[0], fantasia: 'Nova' }];
    const v = validateLojasSheet(rows, baseline);
    assert.equal(v.hasDirty, true);
    assert.equal(v.cells.get('100::fantasia')?.status, 'dirty');
    assert.equal(v.hasErrors, false);
  });
});
