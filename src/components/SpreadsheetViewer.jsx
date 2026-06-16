/**
 * Visualização estilo planilha (Excel) — matriz com células vazias preservadas.
 */
import { useMemo } from 'react';
import { trimMatrix } from '../utils/spreadsheetMatrix.js';

/**
 * @param {object} props
 * @param {unknown[][]} props.matrix
 * @param {string} [props.caption]
 * @param {number} [props.maxHeight]
 */
export function SpreadsheetViewer({ matrix, caption, maxHeight = 420 }) {
  const grid = useMemo(() => trimMatrix(matrix || []), [matrix]);

  if (!grid.length) {
    return <p className="form-hint">Nenhum dado para exibir.</p>;
  }

  const colCount = Math.max(...grid.map((r) => r.length), 1);

  return (
    <div className="sheet-viewer-wrap">
      {caption ? <p className="sheet-viewer-caption">{caption}</p> : null}
      <div className="sheet-viewer-scroll" style={{ maxHeight }}>
        <table className="sheet-viewer-table" role="grid">
          <tbody>
            {grid.map((row, ri) => (
              <tr key={ri}>
                {Array.from({ length: colCount }, (_, ci) => {
                  const cell = row[ci];
                  const empty = cell == null || cell === '';
                  return (
                    <td key={ci} className={empty ? 'sheet-viewer-cell--empty' : 'sheet-viewer-cell--filled'}>
                      {empty ? '\u00a0' : String(cell)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
