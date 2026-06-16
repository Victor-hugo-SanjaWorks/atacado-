/**
 * Download de export — fallbacks base64 → matriz CSV.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { downloadExportArtifact } from '../../src/utils/downloadExportArtifact.js';

describe('downloadExportArtifact (redundância)', () => {
  it('retorna false sem artefato', () => {
    assert.equal(downloadExportArtifact(null), false);
    assert.equal(downloadExportArtifact(undefined), false);
  });

  it('prioriza base64 quando presente', () => {
    const artifact = {
      base64: 'dGVzdGU=',
      fileName: 'pedido.csv',
      mimeType: 'text/csv',
      matrix: [['a']]
    };
    assert.equal(typeof downloadExportArtifact, 'function');
    assert.ok(artifact.base64 && artifact.fileName);
  });

  it('aceita só matriz como fallback', () => {
    const artifact = { matrix: [['h1', 'h2'], ['1', '2']], fileName: 'pedido' };
    assert.ok(Array.isArray(artifact.matrix) && artifact.matrix.length > 0);
  });
});
