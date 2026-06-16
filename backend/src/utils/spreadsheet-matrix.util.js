/**
 * Matriz de planilha com células vazias (null/undefined = célula em branco).
 * Suporta export CSV (;) e alimentação do SheetJS (xlsx).
 */

/**
 * @param {unknown} value
 */
export function escapeCsvCell(value) {
  const s = value == null ? '' : String(value);
  if (/[",;\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/**
 * @param {unknown[][]} matrix
 * @param {string} [sep]
 */
export function matrixToCsv(matrix, sep = ';') {
  return matrix
    .map((row) =>
      row.map((cell) => escapeCsvCell(cell == null || cell === '' ? '' : cell)).join(sep)
    )
    .join('\r\n');
}

/**
 * @param {number} cols
 * @param {number} rows
 */
export function emptyMatrix(cols, rows) {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => ''));
}

/**
 * Coloca valor em [row][col] (0-based).
 * @param {unknown[][]} matrix
 * @param {number} row
 * @param {number} col
 * @param {unknown} value
 */
export function setCell(matrix, row, col, value) {
  while (matrix.length <= row) matrix.push([]);
  while (matrix[row].length <= col) matrix[row].push('');
  matrix[row][col] = value;
}

/**
 * @param {unknown[][]} matrix
 */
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
  while (maxRow > 0) {
    const row = matrix[maxRow - 1];
    const hasData = row?.some((c) => c != null && c !== '');
    if (hasData) break;
    maxRow--;
  }
  return matrix.slice(0, maxRow).map((row) => {
    const out = row.slice(0, maxCol);
    while (out.length < maxCol) out.push('');
    return out;
  });
}
