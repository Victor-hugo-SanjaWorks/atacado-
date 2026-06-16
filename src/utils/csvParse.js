/**
 * Converte CSV (;) simples em matriz — respeita aspas.
 * @param {string} csv
 * @param {string} [sep]
 * @returns {string[][]}
 */
export function csvToMatrix(csv, sep = ';') {
  const lines = String(csv || '').split(/\r?\n/).filter((l, i, arr) => i < arr.length - 1 || l.length > 0);
  return lines.map((line) => {
    /** @type {string[]} */
    const row = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cur += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === sep) {
        row.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    row.push(cur);
    return row;
  });
}
