/**
 * Latência de funções puras (sem I/O) — regressão se algo ficar pesado.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildPedidoModeloMatrix, FORNECEDOR_NOME } from '../../shared/pedido-modelo-export.mjs';
import { matrixToCsv as matrixToCsvExport } from '../../backend/src/utils/spreadsheet-matrix.util.js';
import { matrixToCsv, emptyMatrix, setCell, trimMatrix } from '../../backend/src/utils/spreadsheet-matrix.util.js';
import { resolveAdminEmail } from '../../backend/src/services/auth.service.js';
import { benchSync, assertUnderMs } from './_helpers/bench.mjs';

const exportSample = {
  order: {
    id: 'lat-1',
    createdAt: new Date().toISOString(),
    flowMode: 'comprar',
    total: 120,
    observation: 'bench',
    items: Array.from({ length: 25 }, (_, i) => ({
      id: String(i + 1),
      name: `Produto ${i + 1}`,
      mode: 'kg',
      qty: 1,
      unitLabel: 'kg',
      subtotal: 4.8
    }))
  },
  client: {
    fantasia: 'Bench Store',
    razaoSocial: 'Bench LTDA',
    empenhoId: '1',
    empenhoLabel: 'E1',
    refCodigo: '1'
  }
};

describe('latência — funções puras', () => {
  it('resolveAdminEmail < 0.05ms médio', () => {
    assertUnderMs(benchSync(() => resolveAdminEmail('Admin'), 3000), 0.05, 'resolveAdminEmail');
  });

  it('matrixToCsv (50 linhas) < 2ms médio', () => {
    const m = emptyMatrix(8, 50);
    for (let r = 0; r < 50; r++) setCell(m, r, 1, `cell-${r}`);
    const trimmed = trimMatrix(m);
    assertUnderMs(benchSync(() => matrixToCsv(trimmed), 200), 2, 'matrixToCsv');
  });

  it('buildPedidoModeloMatrix (25 itens) < 30ms médio', () => {
    const avg = benchSync(
      () => {
        const m = buildPedidoModeloMatrix({ ...exportSample, hideContract: true });
        matrixToCsvExport(m);
      },
      40
    );
    assertUnderMs(avg, 30, 'buildPedidoModeloMatrix csv');
  });

  it('matriz modelo inclui fornecedor', () => {
    const m = buildPedidoModeloMatrix(exportSample);
    assert.ok(m.flat().join('|').includes(FORNECEDOR_NOME));
  });
});
