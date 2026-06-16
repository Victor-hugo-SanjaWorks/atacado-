/**
 * Modais de revisão e sucesso do pedido — componente burdo (só UI) para manter ProductsPage enxuto.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Download, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import * as buyerApi from '../api/buyerApi.js';
import { downloadExportArtifact } from '../utils/downloadExportArtifact.js';
import { formatQtyDisplay } from '../utils/qty.js';

const money = (value) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/**
 * @param {object} props
 * @param {boolean} props.showReview
 * @param {object|null} props.buyerSession
 * @param {object[]} props.items
 * @param {string} props.observation
 * @param {number} [props.attachmentCount]
 * @param {number} props.total
 * @param {() => void} props.onCloseReview
 * @param {(deliveryDate: string|null) => void} props.onConfirm
 */
export function ReviewPedidoModal({
  showReview,
  buyerSession,
  items,
  observation,
  attachmentCount = 0,
  total,
  onCloseReview,
  onConfirm
}) {
  const [deliveryOptions, setDeliveryOptions] = useState([]);
  const [deliveryDate, setDeliveryDate] = useState('');
  const [deliveryLoading, setDeliveryLoading] = useState(false);

  useEffect(() => {
    if (!showReview) return;
    setDeliveryLoading(true);
    buyerApi
      .fetchDeliveryOptions()
      .then((res) => {
        const opts = res?.options || [];
        setDeliveryOptions(opts);
        setDeliveryDate((prev) => {
          if (prev && opts.some((o) => o.date === prev)) return prev;
          return opts[0]?.date || '';
        });
      })
      .catch(() => {
        setDeliveryOptions([]);
        setDeliveryDate('');
      })
      .finally(() => setDeliveryLoading(false));
  }, [showReview]);

  const requiresDelivery = deliveryOptions.length > 0;
  const canConfirm = !requiresDelivery || Boolean(deliveryDate);

  return (
    <AnimatePresence>
      {showReview && (
        <motion.section className="success-backdrop review-z" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            className="review-modal"
            initial={{ scale: 0.92, y: 24, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 16, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          >
            <h3 className="review-title">Resumo do pedido</h3>
            <p className="review-sub">Confira os itens e o dia de entrega antes de confirmar.</p>

            {buyerSession && (
              <div className="review-client-block">
                <strong>{buyerSession.fantasia || buyerSession.razaoSocial}</strong>
              </div>
            )}

            {requiresDelivery ? (
              <label className="review-delivery-field">
                <span>Dia de entrega</span>
                {deliveryLoading ? (
                  <span className="form-hint">Carregando datas…</span>
                ) : (
                  <select
                    className="review-delivery-select"
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                    aria-label="Selecione o dia de entrega"
                  >
                    <option value="">Selecione…</option>
                    {deliveryOptions.map((opt) => (
                      <option key={opt.date} value={opt.date}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                )}
              </label>
            ) : null}

            <div className="review-items-wrap">
              {items.map((item) => (
                <div key={item.id} className="review-line">
                  <span>{item.name}</span>
                  <span>
                    {formatQtyDisplay(item.qty)}× {item.mode === 'kg' ? 'kg' : item.unitLabel} · {money(item.subtotal)}
                  </span>
                </div>
              ))}
            </div>

            {observation.trim() ? (
              <p className="review-obs">
                <strong>Obs:</strong> {observation.trim()}
              </p>
            ) : null}

            {attachmentCount > 0 ? (
              <p className="review-obs">
                <strong>Anexos:</strong> {attachmentCount} arquivo(s) de foto/documento
              </p>
            ) : null}

            <p className="review-total-row">
              Total <strong>{money(total)}</strong>
            </p>

            <div className="review-actions">
              <button type="button" className="btn-secondary" onClick={onCloseReview}>
                Voltar
              </button>
              <button
                type="button"
                className="confirm-btn"
                disabled={!canConfirm || deliveryLoading}
                onClick={() => onConfirm(requiresDelivery ? deliveryDate : null)}
              >
                Confirmar pedido
              </button>
            </div>
          </motion.div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}

/**
 * @param {object} props
 * @param {boolean} props.open
 * @param {object|null} props.lastOrder
 * @param {() => void} props.onOk
 * @param {() => void} [props.onGoHome]
 * @param {() => void} [props.onGoOrders]
 */
export function SucessoPedidoModal({ open, lastOrder, onOk, onGoHome, onGoOrders }) {
  return (
    <AnimatePresence>
      {open && lastOrder && (
        <motion.section className="success-backdrop review-z" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            className="success-modal success-modal--simple"
            initial={{ scale: 0.88, y: 20, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.95, y: 12, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
          >
            <motion.div
              className="success-icon-wrap"
              initial={{ rotate: -8, scale: 0.8 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ delay: 0.05, type: 'spring', stiffness: 240, damping: 12 }}
            >
              <CheckCircle2 size={44} color="#2E7D32" />
              <Sparkles size={18} className="success-spark" />
            </motion.div>
            <h3>Pedido confirmado</h3>
            <p className="success-modal-lead">Seu pedido foi registrado com sucesso.</p>
            {lastOrder.deliveryDate ? (
              <p className="success-modal-total">
                Entrega prevista: <strong>{lastOrder.deliveryDateLabel || lastOrder.deliveryDate}</strong>
              </p>
            ) : null}
            <p className="success-modal-total">
              Total: <strong>{money(lastOrder.total)}</strong>
            </p>
            <div className="success-actions">
              {lastOrder.export ? (
                <button
                  type="button"
                  className="confirm-btn"
                  onClick={() =>
                    downloadExportArtifact(lastOrder.export, {
                      asCsv: !String(lastOrder.export.mimeType || '').includes('csv')
                    })
                  }
                >
                  <Download size={16} />
                  Baixar CSV
                </button>
              ) : null}
              <button type="button" className="btn-secondary" onClick={onOk}>
                Continuar
              </button>
              {onGoOrders ? (
                <button type="button" className="btn-secondary" onClick={onGoOrders}>
                  Ver pedidos
                </button>
              ) : null}
              {onGoHome ? (
                <button type="button" className="btn-secondary" onClick={onGoHome}>
                  Início
                </button>
              ) : null}
            </div>
          </motion.div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
