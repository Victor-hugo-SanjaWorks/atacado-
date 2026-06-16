/**
 * Histórico de pedidos do comprador — listar e repetir compra.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Download, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BuyerAppNav } from '../components/BuyerAppNav.jsx';
import * as buyerApi from '../api/buyerApi.js';
import { createOrderExport } from '../api/exportApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { downloadExportArtifact } from '../utils/downloadExportArtifact.js';
import { formatApiError } from '../utils/apiError.js';
import { formatDateTimeBr } from '../utils/datetime.js';
import { formatQtyDisplay } from '../utils/qty.js';

const money = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const isStoreSession = (role) => role === 'buyer' || role === 'store_admin' || role === 'store_attendant';

export default function BuyerOrdersPage() {
  const navigate = useNavigate();
  const { loading, role } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loadErr, setLoadErr] = useState('');
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [expandedId, setExpandedId] = useState('');
  const [exportingId, setExportingId] = useState('');

  const load = useCallback(async () => {
    setLoadingOrders(true);
    setLoadErr('');
    try {
      const { orders: list } = await buyerApi.fetchBuyerOrders(50);
      setOrders(list || []);
    } catch (e) {
      setLoadErr(formatApiError(e, 'Erro ao carregar pedidos.'));
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    if (loading) return;
    if (role === 'admin') {
      navigate('/admin', { replace: true });
      return;
    }
    if (!isStoreSession(role)) {
      navigate('/login', { replace: true });
      return;
    }
    load();
  }, [loading, role, navigate, load]);

  const repeatOrder = (order) => {
    const flow = order.flowMode === 'trocas' ? 'trocas' : 'comprar';
    const cart = {};
    for (const item of order.items || []) {
      if (item.qty > 0) {
        cart[item.id] = { mode: item.mode, qty: item.qty };
      }
    }
    navigate(`/produtos?fluxo=${encodeURIComponent(flow)}`, {
      state: {
        repeatCart: cart,
        repeatObservation: order.observation || ''
      }
    });
  };

  const downloadCsv = async (orderId) => {
    setExportingId(orderId);
    try {
      const res = await createOrderExport(orderId, 'csv');
      downloadExportArtifact(res, { asCsv: true });
    } catch (e) {
      window.alert(formatApiError(e, 'Não foi possível baixar o arquivo.'));
    } finally {
      setExportingId('');
    }
  };

  if (loading || !isStoreSession(role)) return null;

  return (
    <main className="premium-container buyer-orders-page">
      <section className="glass-card animate-fade-in">
        <BuyerAppNav current="pedidos" showBack />

        <header className="buyer-orders-head">
          <h1>Meus pedidos</h1>
          <p className="form-hint">Toque em um pedido para ver os itens. Use repetir para montar o carrinho de novo.</p>
        </header>

        {loadingOrders ? <p className="form-hint">Carregando…</p> : null}
        {loadErr ? <p className="form-error">{loadErr}</p> : null}

        {!loadingOrders && !loadErr && orders.length === 0 ? (
          <p className="form-hint">Você ainda não fez pedidos por aqui.</p>
        ) : null}

        <ul className="buyer-orders-list">
          {orders.map((order) => (
            <li key={order.id} className="buyer-order-item">
              <button
                type="button"
                className="buyer-order-head"
                onClick={() => setExpandedId((prev) => (prev === order.id ? '' : order.id))}
              >
                <div>
                  <strong>
                    {order.flowMode === 'trocas' ? 'Trocas' : 'Compra'} · {money(order.total)}
                  </strong>
                  <span>{formatDateTimeBr(order.createdAt)}</span>
                  <span className="buyer-order-meta">
                    {(order.items || []).length} item(ns)
                    {order.observation ? ' · com observação' : ''}
                  </span>
                </div>
                <motion.span animate={{ rotate: expandedId === order.id ? 180 : 0 }}>
                  <ChevronDown size={18} />
                </motion.span>
              </button>

              <AnimatePresence>
                {expandedId === order.id && (
                  <motion.div
                    className="buyer-order-detail"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                  >
                    <ul className="buyer-order-lines">
                      {(order.items || []).map((item) => (
                        <li key={`${order.id}_${item.id}_${item.mode}`}>
                          <span>{item.name}</span>
                          <span>
                            {formatQtyDisplay(item.qty)} {item.mode === 'kg' ? 'kg' : item.unitLabel} — {money(item.subtotal)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {order.observation ? (
                      <p className="form-hint">
                        <strong>Obs:</strong> {order.observation}
                      </p>
                    ) : null}
                    <div className="buyer-order-actions">
                      <button type="button" className="confirm-btn" onClick={() => repeatOrder(order)}>
                        <RotateCcw size={16} />
                        Repetir compra
                      </button>
                      <button
                        type="button"
                        className="ghost-btn"
                        disabled={exportingId === order.id}
                        onClick={() => downloadCsv(order.id)}
                      >
                        <Download size={16} />
                        {exportingId === order.id ? 'Baixando…' : 'Baixar CSV'}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
