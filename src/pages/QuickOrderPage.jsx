import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, ChevronDown, Minus, Package, Scale, ShoppingBasket, Plus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { clampQty, formatQtyDisplay, parseQtyInput, qtyStep } from '../utils/qty.js';

const products = [
  { id: 'banana', name: 'Banana Prata', image: '/1.png', priceKg: 6.9, pricePack: 17.5 },
  { id: 'maca', name: 'Maca Gala', image: '/1.png', priceKg: 12.9, pricePack: 32.9 },
  { id: 'tomate', name: 'Tomate Italiano', image: '/1.png', priceKg: 9.5, pricePack: 24.0 },
  { id: 'batata', name: 'Batata Lavada', image: '/1.png', priceKg: 5.5, pricePack: 27.0 },
  { id: 'cenoura', name: 'Cenoura Organica', image: '/1.png', priceKg: 7.4, pricePack: 20.0 },
  { id: 'brocolis', name: 'Brocolis Ninja', image: '/1.png', priceKg: 16.9, pricePack: 39.0 }
];

const money = (value) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default function QuickOrderPage() {
  const [activeProductId, setActiveProductId] = useState(products[0].id);
  const [cart, setCart] = useState({});
  const [showConfirmed, setShowConfirmed] = useState(false);
  const [seenProducts, setSeenProducts] = useState(() => new Set());
  const [qtyDraft, setQtyDraft] = useState({});
  const productRefs = useRef({});

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        setSeenProducts((prev) => {
          const next = new Set(prev);
          entries.forEach((entry) => {
            if (entry.isIntersecting && entry.target.dataset.productId) {
              next.add(entry.target.dataset.productId);
            }
          });
          return next;
        });
      },
      { threshold: 0.65 }
    );

    const refs = productRefs.current;
    products.forEach((product) => {
      const el = refs[product.id];
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const updateCart = (productId, patch) => {
    setCart((prev) => {
      const current = prev[productId] ?? { mode: 'kg', qty: 0 };
      return { ...prev, [productId]: { ...current, ...patch } };
    });
  };

  const setMode = (productId, mode) => {
    const cur = cart[productId]?.qty ?? 0;
    updateCart(productId, { mode, qty: cur > 0 ? cur : 0 });
  };

  const changeQty = (productId, delta) => {
    const current = cart[productId] ?? { mode: 'kg', qty: 0 };
    const step = qtyStep(current.mode);
    updateCart(productId, { qty: clampQty(current.qty, delta * step) });
  };

  const commitQty = (productId) => {
    const raw = qtyDraft[productId];
    if (raw !== undefined) {
      updateCart(productId, { qty: parseQtyInput(raw) });
      setQtyDraft((d) => {
        const next = { ...d };
        delete next[productId];
        return next;
      });
    }
  };

  const displayQty = (productId, qty) => {
    if (qtyDraft[productId] !== undefined) return qtyDraft[productId];
    return qty > 0 ? formatQtyDisplay(qty) : '';
  };

  const items = useMemo(
    () =>
      products
        .map((product) => {
          const selection = cart[product.id];
          if (!selection || selection.qty <= 0) return null;
          const unitPrice = selection.mode === 'kg' ? product.priceKg : product.pricePack;
          return {
            ...product,
            mode: selection.mode,
            qty: selection.qty,
            subtotal: unitPrice * selection.qty
          };
        })
        .filter(Boolean),
    [cart]
  );

  const total = useMemo(() => items.reduce((acc, item) => acc + item.subtotal, 0), [items]);
  const hasSeenAll = seenProducts.size === products.length;
  const canConfirm = hasSeenAll && items.length > 0;

  return (
    <main className="order-container">
      <header className="order-header">
        <div>
          <p className="eyebrow">Atacado Jeronimo</p>
          <h1>Pedido rapido</h1>
          <span>{hasSeenAll ? 'Todos os produtos vistos' : `Veja todos os ${products.length} produtos para liberar`}</span>
        </div>
        <div className="header-badge">
          <ShoppingBasket size={18} />
          <strong>{items.length}</strong>
        </div>
      </header>

      <section className="product-scroll" aria-label="Lista de produtos">
        {products.map((product, idx) => {
          const selected = cart[product.id] ?? { mode: 'kg', qty: 0 };
          const isActive = activeProductId === product.id;
          return (
            <motion.article
              key={product.id}
              ref={(el) => {
                productRefs.current[product.id] = el;
              }}
              data-product-id={product.id}
              className={`product-card ${isActive ? 'active' : ''}`}
              onClick={() => setActiveProductId((prev) => (prev === product.id ? '' : product.id))}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05, duration: 0.28 }}
            >
              <img src={product.image} alt={product.name} className="product-image" />
              <div className="product-main">
                <div className="product-top">
                  <h2>{product.name}</h2>
                  <motion.span animate={{ rotate: isActive ? 180 : 0 }}>
                    <ChevronDown size={18} />
                  </motion.span>
                </div>
                <p>{money(product.priceKg)}/kg ou {money(product.pricePack)}/pacote</p>

                <AnimatePresence>
                  {isActive && (
                    <motion.div
                      className="expand-area"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="mode-row">
                        <button
                          type="button"
                          className={`mode-btn ${selected.mode === 'kg' ? 'selected' : ''}`}
                          onClick={() => setMode(product.id, 'kg')}
                        >
                          <Scale size={16} />
                          Kg
                        </button>
                        <button
                          type="button"
                          className={`mode-btn ${selected.mode === 'pack' ? 'selected' : ''}`}
                          onClick={() => setMode(product.id, 'pack')}
                        >
                          <Package size={16} />
                          Pacote
                        </button>
                      </div>

                      <div className="qty-row">
                        <button type="button" className="qty-btn" onClick={() => changeQty(product.id, -1)}>
                          <Minus size={16} />
                        </button>
                        <input
                          className="qty-input"
                          type="text"
                          inputMode="decimal"
                          placeholder="0"
                          aria-label={`Quantidade de ${product.name}`}
                          value={displayQty(product.id, selected.qty)}
                          onChange={(e) => {
                            const v = e.target.value;
                            if (v === '' || /^[\d.,\s]*$/.test(v)) {
                              setQtyDraft((d) => ({ ...d, [product.id]: v }));
                            }
                          }}
                          onBlur={() => commitQty(product.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitQty(product.id);
                              e.currentTarget.blur();
                            }
                          }}
                        />
                        <button type="button" className="qty-btn" onClick={() => changeQty(product.id, 1)}>
                          <Plus size={16} />
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.article>
          );
        })}
      </section>

      <footer className="checkout-bar">
        <div className="total-block">
          <span>Total</span>
          <strong>{money(total)}</strong>
        </div>
        <button
          type="button"
          className="confirm-btn"
          disabled={!canConfirm}
          onClick={() => setShowConfirmed(true)}
        >
          Confirmar pedido
        </button>
      </footer>

      <AnimatePresence>
        {showConfirmed && (
          <motion.section
            className="confirm-sheet"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          >
            <header>
              <div>
                <p>Pedido confirmado</p>
                <h3>{money(total)}</h3>
              </div>
              <CheckCircle2 size={28} color="#2E7D32" />
            </header>
            <div className="confirm-list">
              {items.map((item) => (
                <div key={item.id} className="confirm-item">
                  <span>{item.name}</span>
                  <span>
                    {formatQtyDisplay(item.qty)} {item.mode === 'kg' ? 'kg' : 'pacote(s)'} - {money(item.subtotal)}
                  </span>
                </div>
              ))}
            </div>
            <button type="button" className="confirm-btn" onClick={() => setShowConfirmed(false)}>
              Fechar
            </button>
          </motion.section>
        )}
      </AnimatePresence>
    </main>
  );
}
