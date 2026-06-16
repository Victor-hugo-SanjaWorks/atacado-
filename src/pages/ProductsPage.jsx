/**
 * Tela de pedido do comprador — catálogo filtrado por empenho no servidor.
 * Fluxo comprar/trocas via query ?fluxo= (sem localStorage).
 */
import { motion } from 'framer-motion';
import { LogOut, Search, ShoppingBasket, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import * as buyerApi from '../api/buyerApi.js';
import { BuyerAppNav } from '../components/BuyerAppNav.jsx';
import { BuyerProductCards } from '../components/BuyerProductCards.jsx';
import { TrocasAttachments } from '../components/TrocasAttachments.jsx';
import { ReviewPedidoModal, SucessoPedidoModal } from '../components/PedidoCheckoutModals.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDeliveryDaysLong } from '../utils/deliveryDaysFmt.js';
import { downloadOrderCsv, shareExportIfPossible, shareOrderCsvIfPossible } from '../utils/orderExport.js';
import { downloadExportArtifact } from '../utils/downloadExportArtifact.js';
import { formatApiError } from '../utils/apiError.js';
import { readCatalogCache, writeCatalogCache } from '../utils/catalogCache.js';
import { formatDeliveryDateLabel } from '../utils/deliveryDate.js';
import { clampQty, convertQtyOnModeSwitch, normalizeQtyForMode, parseQtyInput } from '../utils/qty.js';

const money = (value) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const isStoreSession = (role) => role === 'buyer' || role === 'store_admin' || role === 'store_attendant';

export default function ProductsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { client: buyerSession, role, loading, logout, syncStoreProfile } = useAuth();
  const displayClient = buyerSession;

  const flowMode = searchParams.get('fluxo') === 'trocas' ? 'trocas' : searchParams.get('fluxo') === 'comprar' ? 'comprar' : null;

  const [products, setProducts] = useState([]);
  const [activeProductId, setActiveProductId] = useState('');
  const [cart, setCart] = useState({});
  const [observation, setObservation] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showReview, setShowReview] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [lastOrder, setLastOrder] = useState(null);
  const [catalogError, setCatalogError] = useState('');
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [repeatNotice, setRepeatNotice] = useState('');
  const [trocasAttachments, setTrocasAttachments] = useState(/** @type {object[]} */ ([]));
  const [attachmentWarnings, setAttachmentWarnings] = useState(/** @type {string[]} */ ([]));

  useEffect(() => {
    if (showReview) syncStoreProfile();
  }, [showReview, syncStoreProfile]);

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
    if (!flowMode) {
      navigate('/fluxo', { replace: true });
      return;
    }
    const cached = readCatalogCache();
    if (cached?.length) {
      setProducts(cached);
      setActiveProductId(cached[0]?.id ?? '');
      setCatalogLoading(false);
    }

    let cancelled = false;
    (async () => {
      if (!cached?.length) setCatalogLoading(true);
      try {
        const { products: list } = await buyerApi.fetchBuyerCatalog();
        if (cancelled) return;
        setProducts(list);
        setActiveProductId(list[0]?.id ?? '');
        setCatalogError('');
        writeCatalogCache(list);
      } catch (e) {
        if (!cancelled && !cached?.length) {
          setCatalogError(formatApiError(e, 'Erro ao carregar o catálogo.'));
        }
      } finally {
        if (!cancelled) setCatalogLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loading, role, flowMode, navigate]);

  useEffect(() => {
    const state = /** @type {{ repeatCart?: Record<string, { mode: string, qty: number }>, repeatObservation?: string }|null} */ (
      location.state
    );
    if (!state?.repeatCart || products.length === 0) return;

    const next = {};
    let matched = 0;
    for (const p of products) {
      const sel = state.repeatCart[p.id];
      if (sel && sel.qty > 0) {
        const mode = sel.mode === 'pack' ? 'pack' : 'kg';
        if ((mode === 'kg' && p.allowKg) || (mode === 'pack' && p.allowPack)) {
          next[p.id] = { mode, qty: normalizeQtyForMode(Math.min(999, sel.qty), mode) };
          matched++;
        }
      }
    }
    setCart(next);
    if (state.repeatObservation) setObservation(state.repeatObservation);
    setRepeatNotice(
      matched > 0
        ? `Carrinho preenchido com ${matched} item(ns) do pedido anterior. Confira quantidades e preços.`
        : 'Não foi possível repetir os itens — o catálogo pode ter mudado.'
    );
    navigate(location.pathname + location.search, { replace: true, state: {} });
  }, [location.state, products, navigate, location.pathname, location.search]);

  const logoff = async () => {
    await logout();
    navigate('/login');
  };

  const updateCart = (productId, patch) => {
    setCart((prev) => {
      const current = prev[productId] ?? { mode: 'kg', qty: 0 };
      return { ...prev, [productId]: { ...current, ...patch } };
    });
  };

  const setMode = (productId, mode) => {
    const product = products.find((p) => p.id === productId);
    const current = cart[productId] ?? { mode: product?.defaultMode === 'pack' ? 'pack' : 'kg', qty: 0 };
    const qty = convertQtyOnModeSwitch(current.qty, current.mode, mode, product?.packWeightKg);
    updateCart(productId, { mode, qty });
  };

  const changeQty = (productId, delta) => {
    const current = cart[productId] ?? { mode: 'kg', qty: 0 };
    const nextQty = clampQty(current.qty, delta, current.mode);
    updateCart(productId, { qty: nextQty });
  };

  const setQty = (productId, qtyRaw) => {
    const mode = cart[productId]?.mode ?? 'kg';
    updateCart(productId, { qty: parseQtyInput(qtyRaw, mode) });
  };

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q) || String(p.id).toLowerCase().includes(q));
  }, [products, searchQuery]);

  const items = useMemo(
    () =>
      products
        .map((product) => {
          const selection = cart[product.id];
          if (!selection || selection.qty <= 0) return null;
          const unitPrice = selection.mode === 'kg' ? product.priceKg : product.pricePack;
          return { ...product, mode: selection.mode, qty: selection.qty, subtotal: unitPrice * selection.qty };
        })
        .filter(Boolean),
    [cart, products]
  );

  const total = useMemo(() => items.reduce((acc, item) => acc + item.subtotal, 0), [items]);
  const weightSummary = useMemo(() => {
    let knownKg = 0;
    let missingPackQty = 0;
    for (const item of items) {
      if (item.mode === 'kg') {
        knownKg += Number(item.qty || 0);
        continue;
      }
      const packWeightKg = Number(item.packWeightKg || 0);
      if (packWeightKg > 0) knownKg += Number(item.qty || 0) * packWeightKg;
      else missingPackQty += Number(item.qty || 0);
    }
    return { knownKg, missingPackQty };
  }, [items]);
  const totalWeightLabel = useMemo(() => {
    const kg = weightSummary.knownKg;
    const missing = weightSummary.missingPackQty;
    if (kg <= 0 && missing > 0) return `Peso total: pendente (${missing} pacote(s) sem peso cadastrado)`;
    const grams = Math.round(kg * 1000);
    const kgFmt = kg.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 3 });
    const gFmt = grams.toLocaleString('pt-BR');
    if (missing > 0) return `Peso total: ${kgFmt} kg (${gFmt} g) + ${missing} pacote(s) sem peso`;
    return `Peso total: ${kgFmt} kg (${gFmt} g)`;
  }, [weightSummary]);
  const canReview = items.length > 0;

  const clientForExport = buyerSession
    ? {
        cnpj: buyerSession.cnpj,
        razaoSocial: buyerSession.razaoSocial,
        empenhoId: buyerSession.empenhoId,
        empenhoLabel: buyerSession.empenhoLabel
      }
    : null;

  const finalizeOrder = async (deliveryDate) => {
    if (!flowMode || !buyerSession) {
      navigate('/fluxo');
      return;
    }
    try {
      const { order: apiOrder, export: exportArtifact, attachmentWarnings: serverAttachWarnings } =
        await buyerApi.createBuyerOrder({
          flowMode,
          observation: observation.trim(),
          exportFormat: 'pdf',
          deliveryDate: deliveryDate || undefined,
          items: items.map((i) => ({ productId: i.id, mode: i.mode, qty: i.qty })),
          attachments: flowMode === 'trocas' ? trocasAttachments : undefined
        });
      const allWarnings = [...attachmentWarnings, ...(serverAttachWarnings || [])];
      if (allWarnings.length) {
        window.alert(allWarnings.join('\n'));
      }
      const order = {
        ...apiOrder,
        role: 'buyer',
        clientCnpj: buyerSession.cnpj,
        clientRazaoSocial: buyerSession.razaoSocial,
        empenhoId: buyerSession.empenhoId,
        empenhoLabel: buyerSession.empenhoLabel,
        deliveryDateLabel: deliveryDate ? formatDeliveryDateLabel(deliveryDate) : null,
        export: exportArtifact
      };
      if (exportArtifact) {
        const shared = await shareExportIfPossible(exportArtifact);
        if (!shared) {
          downloadExportArtifact(exportArtifact, {
            asCsv: false
          });
        }
      } else {
        const shared = await shareOrderCsvIfPossible(order, clientForExport, { buyerFacing: true });
        if (!shared) downloadOrderCsv(order, clientForExport, { buyerFacing: true });
      }
      setLastOrder(order);
      setShowReview(false);
      setShowSuccess(true);
      setObservation('');
      setCart({});
      setTrocasAttachments([]);
      setAttachmentWarnings([]);
    } catch (e) {
      window.alert(formatApiError(e, 'Falha ao registrar o pedido.'));
    }
  };

  if (loading) {
    return (
      <main className="order-container">
        <p className="form-hint page-loading-hint">Carregando sessão…</p>
      </main>
    );
  }
  if (!isStoreSession(role) || !flowMode) return null;

  return (
    <main className="order-container">
      <motion.header className="order-header glass-soft" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <div>
          <p className="eyebrow">Atacado Jeronimo</p>
          <h1 className="title-gradient">{flowMode === 'trocas' ? 'Trocas rapidas' : 'Pedido rapido'}</h1>
          <span>Selecione itens e revise antes de confirmar</span>
          {displayClient && (
            <span className="order-client-line">{displayClient.fantasia || displayClient.razaoSocial}</span>
          )}
          {displayClient?.cnpj ? <span className="order-empenho-line">CNPJ {displayClient.cnpj}</span> : null}
          {displayClient?.deliveryDays ? (
            <span className="order-delivery-line">{formatDeliveryDaysLong(displayClient.deliveryDays)}</span>
          ) : null}
        </div>
        <div className="header-actions">
          <button type="button" className="admin-link" onClick={logoff} aria-label="Fazer logoff">
            <LogOut size={18} />
          </button>
        </div>
      </motion.header>

      <BuyerAppNav current={flowMode === 'trocas' ? 'trocas' : 'comprar'} sticky />

      {repeatNotice ? <p className="form-hint buyer-repeat-notice glass-soft">{repeatNotice}</p> : null}

      <div className="order-search-bar glass-soft" role="search">
        <Search size={18} className="search-icon" aria-hidden />
        <input
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          placeholder="Buscar produto..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          aria-label="Buscar produto"
        />
        {searchQuery ? (
          <button type="button" className="search-clear" onClick={() => setSearchQuery('')} aria-label="Limpar busca">
            <X size={18} />
          </button>
        ) : null}
      </div>

      <section className="product-scroll" aria-label="Lista de produtos">
        {catalogLoading && products.length === 0 ? (
          <p className="empty-catalog">Carregando catálogo…</p>
        ) : null}
        {catalogError ? <p className="empty-catalog">{catalogError}</p> : null}
        {!catalogLoading && !catalogError && visibleProducts.length === 0 ? (
          <p className="empty-catalog">Nenhum produto encontrado.</p>
        ) : null}
        <BuyerProductCards
          visibleProducts={visibleProducts}
          cart={cart}
          activeProductId={activeProductId}
          setActiveProductId={setActiveProductId}
          setMode={setMode}
          changeQty={changeQty}
          setQty={setQty}
        />

        {flowMode === 'trocas' ? (
          <TrocasAttachments
            items={trocasAttachments}
            onChange={setTrocasAttachments}
            warnings={attachmentWarnings}
            onWarningsChange={setAttachmentWarnings}
          />
        ) : null}

        <article className="product-card obs-product-card">
          <div className="product-main" style={{ gridColumn: '1 / -1' }}>
            <div className="product-top">
              <h2>Observacoes</h2>
            </div>
            <p>Opcional - escreva um recado para esse pedido</p>
            <label className="obs-wrap obs-inline">
              <textarea value={observation} onChange={(e) => setObservation(e.target.value)} placeholder="escreva aqui algum detalhe adicional" />
            </label>
          </div>
        </article>
      </section>

      <footer className="checkout-bar">
        <div className="total-block">
          <span>
            <ShoppingBasket size={14} /> {items.length} item(ns)
          </span>
          <span className="weight-line">{totalWeightLabel}</span>
          <strong>{money(total)}</strong>
        </div>
        <button
          type="button"
          className="confirm-btn"
          disabled={!canReview}
          onClick={() => {
            for (const item of items) {
              if (item.mode === 'kg' && item.packWeightKg != null && item.packWeightKg > 0) {
                const ratio = item.qty / item.packWeightKg;
                const rounded = Math.round(ratio);
                if (Math.abs(ratio - rounded) > 0.001) {
                  window.alert(`A quantidade de ${item.name} (${item.qty} kg) deve ser múltipla do pacote de ${item.packWeightKg} kg.`);
                  return;
                }
              }
            }
            setShowReview(true);
          }}
        >
          Revisar pedido
        </button>
      </footer>

      <ReviewPedidoModal
        showReview={showReview}
        buyerSession={displayClient}
        items={items}
        observation={observation}
        attachmentCount={flowMode === 'trocas' ? trocasAttachments.length : 0}
        total={total}
        onCloseReview={() => setShowReview(false)}
        onConfirm={finalizeOrder}
      />

      <SucessoPedidoModal
        open={showSuccess}
        lastOrder={lastOrder}
        onOk={() => {
          setShowSuccess(false);
          setLastOrder(null);
        }}
        onGoHome={() => {
          setShowSuccess(false);
          setLastOrder(null);
          navigate('/fluxo');
        }}
        onGoOrders={() => {
          setShowSuccess(false);
          setLastOrder(null);
          navigate('/meus-pedidos');
        }}
      />
    </main>
  );
}
