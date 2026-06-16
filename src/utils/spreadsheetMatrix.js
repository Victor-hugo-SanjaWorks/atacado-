/**
 * Utilitário de planilha no front — matriz com buracos, CSV e preview.
 */

export function escapeCsvCell(value) {
  const s = value == null ? '' : String(value);
  if (/[",;\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function matrixToCsv(matrix, sep = ';') {
  return matrix
    .map((row) =>
      row.map((cell) => escapeCsvCell(cell == null || cell === '' ? '' : cell)).join(sep)
    )
    .join('\r\n');
}

export function emptyMatrix(cols, rows) {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => ''));
}

export function setCell(matrix, row, col, value) {
  while (matrix.length <= row) matrix.push([]);
  while (matrix[row].length <= col) matrix[row].push('');
  matrix[row][col] = value;
}

export function trimMatrix(matrix) {
  let maxCol = 0;
  for (const row of matrix) {
    for (let c = row.length - 1; c >= 0; c--) {
      if (row[c] != null && row[c] !== '') {
        maxCol = Math.max(maxCol, c + 1);
        break;
      }
    }
  }
  let maxRow = matrix.length;
  while (maxRow > 0 && !matrix[maxRow - 1]?.some((c) => c != null && c !== '')) {
    maxRow--;
  }
  return matrix.slice(0, maxRow).map((row) => {
    const out = row.slice(0, maxCol);
    while (out.length < maxCol) out.push('');
    return out;
  });
}

export function downloadMatrixCsv(matrix, fileName) {
  const bom = '\ufeff';
  const blob = new Blob([bom + matrixToCsv(matrix)], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.csv') ? fileName : `${fileName}.csv`;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadBase64File(base64, fileName, mimeType) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const blob = new Blob([bytes], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
