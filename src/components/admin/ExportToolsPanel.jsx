/**
 * Ferramentas de exportação — preview do layout e documentação da API.
 */
import { useState } from 'react';
import { previewExportTemplate } from '../../api/exportApi.js';
import { formatApiError } from '../../utils/apiError.js';
import { matrixToCsv } from '../../utils/spreadsheetMatrix.js';
import { AdminTabGuide } from './AdminTabGuide.jsx';
import { HelpTip } from '../HelpTip.jsx';
import { ADMIN_TOOLTIPS } from '../../content/adminTooltips.js';
import { ExportPreviewBlock } from '../ExportPreviewBlock.jsx';

export function ExportToolsPanel() {
  const [preview, setPreview] = useState('');
  const [matrix, setMatrix] = useState([]);
  const [loading, setLoading] = useState(false);

  const runPreview = async () => {
    setLoading(true);
    try {
      const res = await previewExportTemplate();
      const m = res.matrix || [];
      setMatrix(m);
      setPreview(res.csvPreview || matrixToCsv(m));
    } catch (e) {
      window.alert(formatApiError(e, 'Erro no preview.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="export-tools-panel">
      <AdminTabGuide
        title="Exportação de pedidos"
        subtitle="Gera XLSX/CSV com cabeçalho em linhas vazias, totais e peso. Após cada pedido a API devolve link público (7 dias) e base64."
        quickSteps={[
          'Comprador confirma pedido → arquivo gerado automaticamente',
          'Use publicUrl em integrações HTTP ou base64 no body',
          'Arquivos expiram e são apagados do servidor'
        ]}
      />

      <div className="export-tools-actions">
        <button type="button" className="confirm-btn" disabled={loading} onClick={runPreview}>
          {loading ? 'Gerando...' : 'Gerar preview de exemplo'}
          <HelpTip text={ADMIN_TOOLTIPS.exportPreview} label="Preview" />
        </button>
      </div>

      <div className="export-api-doc glass-soft">
        <h3>API para integrações</h3>
        <p className="form-hint">
          <strong>POST</strong> <code>/api/v1/exports/pedido/:orderId</code> — corpo: <code>{`{ "format": "xlsx" | "csv" }`}</code>
        </p>
        <p className="form-hint">
          Resposta: <code>publicUrl</code>, <code>base64</code>, <code>expiresAt</code>, <code>fileName</code>
        </p>
        <p className="form-hint">
          Download público (sem login): <code>GET /api/v1/exports/public/:token</code>
        </p>
      </div>

      {preview && matrix.length ? (
        <ExportPreviewBlock matrix={matrix} fileName="preview_pedido.xlsx" caption="Exemplo — cliente, empenho e itens" />
      ) : null}
    </div>
  );
}
