/**
 * Testes de geração CSV / matriz — apagar pasta _tests_staging após aprovar.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeCsvCell,
  matrixToCsv,
  emptyMatrix,
  setCell,
  trimMatrix
} from '../../backend/src/utils/spreadsheet-matrix.util.js';
import { buildPedidoModeloMatrix, fmtWeekdayPt } from '../../shared/pedido-modelo-export.mjs';

describe('escapeCsvCell', () => {
  it('escapa ponto-e-vírgula e aspas', () => {
    assert.equal(escapeCsvCell('a;b'), '"a;b"');
    assert.equal(escapeCsvCell('linha "1"'), '"linha ""1"""');
  });

  it('trata null como vazio', () => {
    assert.equal(escapeCsvCell(null), '');
  });
});

describe('matrixToCsv', () => {
  it('usa separador ; e quebra de linha CRLF', () => {
    const csv = matrixToCsv([
      ['A', 'B'],
      ['1', '2']
    ]);
    assert.equal(csv, 'A;B\r\n1;2');
  });

  it('preserva células vazias no meio da linha', () => {
    const csv = matrixToCsv([['', 'x', '']]);
    assert.equal(csv, ';x;');
  });
});

describe('trimMatrix', () => {
  it('remove linhas e colunas vazias no final', () => {
    const m = emptyMatrix(3, 4);
    setCell(m, 0, 1, 'ok');
    const t = trimMatrix(m);
    assert.equal(t.length, 1);
    assert.equal(t[0].length, 2);
    assert.deepEqual(t[0], ['', 'ok']);
  });
});

describe('fmtWeekdayPt', () => {
  it('usa dia da semana real no fuso SP (não fixo)', () => {
    // 2026-05-26 12:00 UTC = terça em São Paulo
    assert.equal(fmtWeekdayPt('2026-05-26T12:00:00.000Z'), 'terca');
  });
});

describe('buildPedidoModeloMatrix', () => {
  it('inclui fornecedor, requisitante e tabela de preparo', () => {
    const matrix = buildPedidoModeloMatrix({
      order: {
        id: 'ord-1',
        createdAt: '2026-05-26T12:00:00.000Z',
        flowMode: 'comprar',
        total: 50,
        observation: 'Teste',
        items: [
          {
            id: '10',
            name: 'Tomate Higienizada-o',
            mode: 'kg',
            qty: 5,
            unitLabel: 'kg',
            unitPrice: 10,
            subtotal: 50
          }
        ]
      },
      client: {
        fantasia: 'Loja X',
        razaoSocial: 'Loja X LTDA',
        empenhoId: '2522',
        empenhoLabel: 'Empenho 2522',
        refCodigo: '488'
      }
    });

    const flat = matrix.flat().join('|');
    assert.match(flat, /FORNECEDOR/);
    assert.match(flat, /\|data\|terca\|/);
    assert.match(flat, /REQUISITANTE/);
    assert.match(flat, /Tomate/);
    assert.match(flat, /codigo/);
    assert.match(flat, /espessura/);

    const csv = matrixToCsv(matrix);
    assert.ok(csv.includes('Tomate'));
  });

  it('usa corte e espessura do cadastro do produto', () => {
    const matrix = buildPedidoModeloMatrix({
      order: {
        createdAt: '2026-05-26T12:00:00.000Z',
        observation: '',
        items: [{ id: '99', name: 'Cenoura', mode: 'kg', qty: 2, unitPrice: 5, subtotal: 10 }]
      },
      client: { fantasia: 'Loja', refCodigo: '1' },
      productMetaByProductId: { 99: { corte: 'Fatias', espessura: '4 mm' } }
    });
    const flat = matrix.flat().join('|');
    assert.match(flat, /Fatias/);
    assert.match(flat, /4 mm/);
  });

  it('usa nomeProduto do cadastro no bloco de preparo e não inclui setor', () => {
    const matrix = buildPedidoModeloMatrix({
      order: {
        createdAt: '2026-05-26T12:00:00.000Z',
        observation: '',
        items: [
          {
            id: '423',
            name: 'Manga Higienizada-o',
            mode: 'kg',
            qty: 3,
            unitPrice: 9.5,
            subtotal: 28.5
          }
        ]
      },
      client: { fantasia: 'Loja', refCodigo: '1' },
      productMetaByProductId: {
        423: { descricao: 'Manga Higienizada-o', nomeProduto: 'Manga', corte: 'Higienizada-o' }
      }
    });
    const flat = matrix.flat().join('|');
    assert.match(flat, /codigo\|descricao\|produto\|corte\|espessura\|observação\|quantidade/);
    assert.ok(!flat.includes('|setor|'), 'bloco de preparo não deve ter coluna setor');
    assert.match(flat, /423\|Manga Higienizada-o\|Manga\|Higienizada-o/);
  });
});
