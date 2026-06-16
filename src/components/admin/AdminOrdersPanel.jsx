/**
 * Lista de pedidos — filtros por data, loja e faixa de valor.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { Archive, ChevronDown, Download, FileSpreadsheet, FileText, Paperclip, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import * as adminApi from '../../api/adminApi.js';
import { DuoModal } from './DuoModal.jsx';
import { createOrderExport } from '../../api/exportApi.js';
import { downloadExportArtifact } from '../../utils/downloadExportArtifact.js';
import { formatApiError } from '../../utils/apiError.js';
import { formatDateTimeBr } from '../../utils/datetime.js';
import { formatQtyDisplay } from '../../utils/qty.js';
import { formatFileSize } from '../../utils/trocasMedia.js';
import { describeDateRange } from '../../utils/dateRange.js';
import { ExportPreviewBlock } from '../ExportPreviewBlock.jsx';
import { OrderFiltersBar } from './OrderFiltersBar.jsx';

const money = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const EMPTY_FILTERS = {
  dateFrom: null,
  dateTo: null,
  refCodigo: null,
  cnpj: '',
  minTotal: '',
  maxTotal: ''
};

export function AdminOrdersPanel() {
  const [orders, setOrders] = useState([]);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [loadErr, setLoadErr] = useState('');
  const [loading, setLoading] = useState(true);
  const [expandedOrderId, setExpandedOrderId] = useState('');
  const [exportingId, setExportingId] = useState('');
  const [downloadMsg, setDownloadMsg] = useState('');
  const [exportPreview, setExportPreview] = useState(
    /** @type {null | { orderId: string, matrix: unknown[][], fileName: string, mimeType: string, base64: string, publicUrl?: string }} */ (null)
  );
  const [orderDetails, setOrderDetails] = useState(/** @type {Record<string, object>} */ ({}));
  const [showArchived, setShowArchived] = useState(false);
  const [actionBusy, setActionBusy] = useState('');
  const [archiveModal, setArchiveModal] = useState(/** @type {{ orderId: string, comment: string } | null} */ (null));

  const handleExport = async (orderId, format, { showPreview = true } = {}) => {
    const key = `${orderId}_${format}`;
    setExportingId(key);
    setDownloadMsg('');
    try {
      const res = await createOrderExport(orderId, format);
      const ok = downloadExportArtifact(res, { asCsv: format === 'csv' });
      if (ok) {
        setDownloadMsg(format === 'csv' ? 'CSV baixado no seu dispositivo.' : 'Planilha baixada.');
        window.setTimeout(() => setDownloadMsg(''), 4000);
      }
      if (showPreview) {
        setExportPreview({
          orderId,
          matrix: res.matrix || [],
          fileName: res.fileName,
          mimeType: res.mimeType,
          base64: res.base64,
          publicUrl: res.publicUrl
        });
        setExpandedOrderId(orderId);
      }
    } catch (e) {
      window.alert(formatApiError(e, 'Falha ao exportar.'));
    } finally {
      setExportingId('');
    }
  };

  useEffect(() => {
    if (!expandedOrderId) return;
    const summary = orders.find((o) => o.id === expandedOrderId);
    if (!summary?.attachmentCount || orderDetails[expandedOrderId]) return;
    adminApi
      .fetchAdminOrder(expandedOrderId)
      .then((res) => {
        if (res?.order) {
          setOrderDetails((prev) => ({ ...prev, [expandedOrderId]: res.order }));
        }
      })
      .catch(() => {});
  }, [expandedOrderId, orders, orderDetails]);

  const reload = useCallback(async () => {
    setLoading(true);
    setLoadErr('');
    try {
      const { orders: list } = await adminApi.fetchAdminOrders({
        limit: 200,
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        refCodigo: filters.refCodigo,
        cnpj: filters.cnpj,
        minTotal: filters.minTotal,
        maxTotal: filters.maxTotal,
        includeArchived: showArchived
      });
      setOrders(list || []);
    } catch (e) {
      setLoadErr(formatApiError(e, 'Erro ao carregar pedidos.'));
    } finally {
      setLoading(false);
    }
  }, [filters, showArchived]);

  const handleArchive = async () => {
    if (!archiveModal?.orderId) return;
    const orderId = archiveModal.orderId;
    setActionBusy(`archive_${orderId}`);
    try {
      await adminApi.archiveAdminOrder(orderId, archiveModal.comment);
      setArchiveModal(null);
      if (expandedOrderId === orderId) setExpandedOrderId('');
      await reload();
    } catch (e) {
      window.alert(formatApiError(e, 'Falha ao arquivar pedido.'));
    } finally {
      setActionBusy('');
    }
  };

  const handleDelete = async (orderId) => {
    if (
      !window.confirm(
        'Apagar este pedido permanentemente? Itens, anexos e exportações serão removidos. Não dá para desfazer.'
      )
    ) {
      return;
    }
    setActionBusy(`delete_${orderId}`);
    try {
      await adminApi.deleteAdminOrder(orderId);
      if (expandedOrderId === orderId) setExpandedOrderId('');
      setExportPreview((prev) => (prev?.orderId === orderId ? null : prev));
      await reload();
    } catch (e) {
      window.alert(formatApiError(e, 'Falha ao apagar pedido.'));
    } finally {
      setActionBusy('');
    }
  };

  useEffect(() => {
    reload();
  }, [reload]);

  const filterHint = [];
  if (filters.dateFrom) filterHint.push(describeDateRange(filters.dateFrom, filters.dateTo));
  if (filters.refCodigo) filterHint.push(`Loja ${filters.refCodigo}`);
  if (filters.cnpj) filterHint.push(`CNPJ ${filters.cnpj}`);
  const hasMin = filters.minTotal !== '' && !Number.isNaN(Number(filters.minTotal));
  const hasMax = filters.maxTotal !== '' && !Number.isNaN(Number(filters.maxTotal));
  if (hasMin && hasMax) {
    filterHint.push(`${money(filters.minTotal)} – ${money(filters.maxTotal)}`);
  } else if (hasMin) {
    filterHint.push(`≥ ${money(filters.minTotal)}`);
  } else if (hasMax) {
    filterHint.push(`≤ ${money(filters.maxTotal)}`);
  }

  return (
    <section className="admin-list admin-list-card">
      <header className="admin-section-head">
        <h2>Pedidos</h2>
        <p className="form-hint">Toque no pedido para ver itens · PDF rápido ao lado</p>
        {downloadMsg ? <p className="form-hint order-download-ok">{downloadMsg}</p> : null}
      </header>

      <OrderFiltersBar filters={filters} onChange={setFilters} resultCount={orders.length} />

      <label className="order-archived-toggle">
        <input
          type="checkbox"
          checked={showArchived}
          onChange={(e) => setShowArchived(e.target.checked)}
        />
        Incluir pedidos arquivados
      </label>

      {loading ? (
        <p className="form-hint">Carregando pedidos...</p>
      ) : loadErr ? (
        <p className="form-error">{loadErr}</p>
      ) : orders.length === 0 ? (
        <p className="form-hint">
          {filterHint.length
            ? `Nenhum pedido com os filtros: ${filterHint.join(' · ')}.`
            : 'Nenhum pedido registrado ainda.'}
        </p>
      ) : (
        <AnimatePresence>
          {orders.map((order) => (
            <motion.article
              key={order.id}
              className={`admin-item order-item${order.archivedAt ? ' order-item--archived' : ''}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="order-head-row">
                <button
                  type="button"
                  className="order-head-btn"
                  onClick={() => setExpandedOrderId((prev) => (prev === order.id ? '' : order.id))}
                >
                  <div>
                    <strong>
                      #{String(order.id).slice(-8)} — {order.flowMode === 'trocas' ? 'Trocas' : 'Compra'}
                      {order.archivedAt ? <span className="order-archived-badge">Arquivado</span> : null}
                    </strong>
                    <span>
                      {formatDateTimeBr(order.createdAt)} · {money(order.total)}
                    </span>
                    {order.clientRazaoSocial ? (
                      <span className="order-client-meta">
                        {order.clientRazaoSocial}
                        {order.refCodigo ? ` · Loja ${order.refCodigo}` : ''}
                        {order.clientCnpj ? ` · CNPJ ${order.clientCnpj}` : ''}
                        {order.empenhoId ? ` · Empenho ${order.empenhoId}` : ''}
                      </span>
                    ) : null}
                  </div>
                  <motion.span animate={{ rotate: expandedOrderId === order.id ? 180 : 0 }}>
                    <ChevronDown size={18} />
                  </motion.span>
                </button>
                <div className="order-head-actions">
                  {!order.archivedAt ? (
                    <button
                      type="button"
                      className="duo-btn duo-btn--ghost order-action-btn"
                      disabled={!!actionBusy || !!exportingId}
                      title="Arquivar pedido"
                      onClick={() => setArchiveModal({ orderId: order.id, comment: '' })}
                    >
                      <Archive size={16} aria-hidden />
                      Arquivar
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="duo-btn duo-btn--ghost order-action-btn danger-text"
                    disabled={!!actionBusy || !!exportingId}
                    title="Apagar pedido"
                    onClick={() => handleDelete(order.id)}
                  >
                    <Trash2 size={16} aria-hidden />
                    {actionBusy === `delete_${order.id}` ? '…' : 'Apagar'}
                  </button>
                  <button
                    type="button"
                    className="duo-btn duo-btn--primary order-csv-quick"
                    disabled={!!exportingId || !!actionBusy}
                    title="Baixar PDF deste pedido"
                    onClick={() => handleExport(order.id, 'pdf', { showPreview: false })}
                  >
                    <FileText size={16} aria-hidden />
                    {exportingId === `${order.id}_pdf` ? '…' : 'PDF'}
                  </button>
                </div>
              </div>
              <AnimatePresence>
                {expandedOrderId === order.id && (
                  <div
                    className="order-expanded"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                  >
                    <div className="order-export-actions order-export-actions--top">
                      <button
                        type="button"
                        className="duo-btn duo-btn--primary"
                        disabled={!!exportingId}
                        onClick={() => handleExport(order.id, 'pdf')}
                      >
                        <FileText size={16} />
                        {exportingId === `${order.id}_pdf` ? 'Gerando…' : 'Baixar PDF'}
                      </button>
                      <button
                        type="button"
                        className="duo-btn duo-btn--ghost"
                        disabled={!!exportingId}
                        onClick={() => handleExport(order.id, 'csv')}
                      >
                        <Download size={16} />
                        {exportingId === `${order.id}_csv` ? 'Gerando…' : 'Baixar CSV'}
                      </button>
                      <button
                        type="button"
                        className="duo-btn duo-btn--ghost"
                        disabled={!!exportingId}
                        onClick={() => handleExport(order.id, 'xlsx')}
                      >
                        <FileSpreadsheet size={16} />
                        {exportingId === `${order.id}_xlsx` ? 'Gerando…' : 'Baixar XLSX'}
                      </button>
                    </div>

                    {exportPreview?.orderId === order.id && exportPreview.matrix?.length ? (
                      <ExportPreviewBlock
                        matrix={exportPreview.matrix}
                        fileName={exportPreview.fileName}
                        mimeType={exportPreview.mimeType}
                        base64={exportPreview.base64}
                        publicUrl={exportPreview.publicUrl}
                      />
                    ) : null}

                    {order.archivedAt ? (
                      <p className="order-archive-note">
                        <strong>Arquivado:</strong> {formatDateTimeBr(order.archivedAt)}
                        {order.archiveComment ? ` — ${order.archiveComment}` : ''}
                      </p>
                    ) : null}
                    {order.observation ? (
                      <p>
                        <strong>Obs:</strong> {order.observation}
                      </p>
                    ) : (
                      <p>
                        <strong>Obs:</strong> Sem observações
                      </p>
                    )}
                    {order.attachmentCount > 0 ? (
                      <div className="order-attachments-block">
                        <strong>
                          <Paperclip size={14} aria-hidden /> Anexos ({order.attachmentCount})
                        </strong>
                        <ul className="order-attachments-list">
                          {(orderDetails[order.id]?.attachments || []).map((att) => (
                            <li key={att.id}>
                              <a
                                href={adminApi.adminOrderAttachmentUrl(order.id, att.id)}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {att.fileName}
                              </a>
                              <span className="form-hint">{formatFileSize(att.sizeBytes)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {order.empenhoLabel ? (
                      <p>
                        <strong>Empenho:</strong> {order.empenhoId} — {order.empenhoLabel}
                      </p>
                    ) : null}
                    <div className="confirm-list">
                      {(order.items || []).map((item) => (
                        <div key={`${order.id}_${item.id}`} className="confirm-item">
                          <span>{item.name}</span>
                          <span>
                            {formatQtyDisplay(item.qty)} {item.mode === 'kg' ? 'kg' : item.unitLabel} — {money(item.subtotal)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </AnimatePresence>
            </motion.article>
          ))}
        </AnimatePresence>
      )}

      <DuoModal
        open={!!archiveModal}
        onClose={() => setArchiveModal(null)}
        title="Arquivar pedido"
        footer={
          <>
            <button type="button" className="duo-btn duo-btn--ghost" onClick={() => setArchiveModal(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="duo-btn duo-btn--primary"
              disabled={!!actionBusy}
              onClick={handleArchive}
            >
              {actionBusy ? 'Arquivando…' : 'Arquivar'}
            </button>
          </>
        }
      >
        <p className="form-hint">
          O pedido some da lista principal e dos gráficos. O comprador também deixa de vê-lo em &quot;Meus pedidos&quot;.
        </p>
        <label className="duo-modal-form">
          Comentário (opcional)
          <textarea
            className="duo-input order-archive-comment"
            rows={3}
            value={archiveModal?.comment || ''}
            onChange={(e) =>
              setArchiveModal((prev) => (prev ? { ...prev, comment: e.target.value } : prev))
            }
            placeholder="Ex: pedido de teste, duplicado, cancelado pela loja…"
          />
        </label>
      </DuoModal>
    </section>
  );
}
