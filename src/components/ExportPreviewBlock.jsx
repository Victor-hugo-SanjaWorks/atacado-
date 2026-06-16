/**
 * Bloco reutilizável: visualização estilo Excel + download opcional.
 */
import { useState } from 'react';
import { Download, Table2 } from 'lucide-react';
import { SpreadsheetViewer } from './SpreadsheetViewer.jsx';
import { downloadExportArtifact } from '../utils/downloadExportArtifact.js';
import { matrixToCsv } from '../utils/spreadsheetMatrix.js';

/**
 * @param {object} props
 * @param {unknown[][]} [props.matrix]
 * @param {string} [props.fileName]
 * @param {string} [props.mimeType]
 * @param {string} [props.base64]
 * @param {string} [props.publicUrl]
 * @param {string} [props.caption]
 */
export function ExportPreviewBlock({ matrix, fileName = 'pedido.xlsx', mimeType, base64, publicUrl, caption }) {
  const [showRaw, setShowRaw] = useState(false);
  const hasMatrix = Array.isArray(matrix) && matrix.length > 0;

  if (!hasMatrix && !base64 && !publicUrl) return null;

  return (
    <div className="export-preview-block">
      {hasMatrix ? (
        <>
          <div className="export-preview-toolbar">
            <span className="export-preview-toolbar-label">
              <Table2 size={16} aria-hidden />
              Visualização da planilha
            </span>
            <div className="export-preview-toolbar-actions">
              {hasMatrix || base64 ? (
                <button
                  type="button"
                  className="confirm-btn export-download-csv-btn"
                  onClick={() =>
                    downloadExportArtifact(
                      { base64, fileName, mimeType, matrix },
                      { asCsv: !String(mimeType || '').includes('csv') }
                    )
                  }
                >
                  <Download size={16} />
                  Baixar CSV
                </button>
              ) : null}
              {base64 && /\.xlsx$/i.test(fileName) ? (
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={() => downloadExportArtifact({ base64, fileName, mimeType, matrix })}
                >
                  <Download size={16} />
                  Baixar XLSX
                </button>
              ) : null}
              {publicUrl ? (
                <a className="ghost-btn export-link-btn" href={publicUrl} target="_blank" rel="noopener noreferrer">
                  Link público
                </a>
              ) : null}
            </div>
          </div>
          <SpreadsheetViewer matrix={matrix} caption={caption} maxHeight={360} />
          <button type="button" className="text-link-btn" onClick={() => setShowRaw((v) => !v)}>
            {showRaw ? 'Ocultar texto CSV' : 'Ver como texto CSV'}
          </button>
          {showRaw ? (
            <label className="export-preview-box">
              Texto CSV
              <textarea readOnly value={matrixToCsv(matrix)} rows={10} spellCheck={false} />
            </label>
          ) : null}
        </>
      ) : (
        <div className="export-preview-toolbar-actions">
          {base64 || hasMatrix ? (
            <button
              type="button"
              className="confirm-btn export-download-csv-btn"
              onClick={() =>
                downloadExportArtifact(
                  { base64, fileName, mimeType, matrix },
                  { asCsv: !String(mimeType || '').includes('csv') }
                )
              }
            >
              <Download size={16} />
              Baixar CSV
            </button>
          ) : null}
          {publicUrl ? (
            <a className="ghost-btn export-link-btn" href={publicUrl} target="_blank" rel="noopener noreferrer">
              Link público
            </a>
          ) : null}
        </div>
      )}
    </div>
  );
}
