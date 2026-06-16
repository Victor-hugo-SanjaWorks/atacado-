/**
 * Dispara download do arquivo de exportação retornado pela API.
 */
import { downloadBase64File, downloadMatrixCsv } from './spreadsheetMatrix.js';

/**
 * @param {object|null|undefined} artifact
 * @param {{ asCsv?: boolean }} [opts] asCsv — força CSV a partir da matriz (útil quando o artefato é XLSX/PDF)
 * @returns {boolean} true se iniciou download
 */
export function downloadExportArtifact(artifact, opts = {}) {
  if (!artifact) return false;

  const asCsv = Boolean(opts.asCsv);
  const matrix = artifact.matrix;
  const baseName = String(artifact.fileName || 'pedido').replace(/\.(xlsx|csv|pdf)$/i, '');

  if (asCsv && Array.isArray(matrix) && matrix.length > 0) {
    downloadMatrixCsv(matrix, `${baseName}.csv`);
    return true;
  }

  if (artifact.base64 && artifact.fileName) {
    downloadBase64File(artifact.base64, artifact.fileName, artifact.mimeType || 'application/octet-stream');
    return true;
  }

  if (Array.isArray(matrix) && matrix.length > 0) {
    downloadMatrixCsv(matrix, `${baseName}.csv`);
    return true;
  }

  return false;
}
