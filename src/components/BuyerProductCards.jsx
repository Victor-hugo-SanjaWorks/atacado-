/**
 * Lista expansível de produtos na tela do comprador (sem lógica de API).
 */
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Minus, Package, Plus, Scale } from 'lucide-react';
import { useState } from 'react';
import { ProductThumb } from './ProductThumb.jsx';
import { formatQtyDisplay } from '../utils/qty.js';

const money = (value) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/**
 * @param {object} props
 * @param {object[]} props.visibleProducts
 * @param {object} props.cart
 * @param {string} props.activeProductId
 * @param {(id: string) => void} props.setActiveProductId
 * @param {(id: string, mode: string) => void} props.setMode
 * @param {(id: string, d: number) => void} props.changeQty
 * @param {(id: string, qtyRaw: string) => void} props.setQty
 */
export function BuyerProductCards({ visibleProducts, cart, activeProductId, setActiveProductId, setMode, changeQty, setQty }) {
  /** @type {[Record<string, string>, import('react').Dispatch<import('react').SetStateAction<Record<string, string>>>]} */
  const [qtyDraft, setQtyDraft] = useState({});

  const displayQty = (productId, qty) => {
    if (qtyDraft[productId] !== undefined) return qtyDraft[productId];
    return qty > 0 ? formatQtyDisplay(qty) : '';
  };

  const commitQty = (productId) => {
    const raw = qtyDraft[productId];
    if (raw !== undefined) {
      setQty(productId, raw);
      setQtyDraft((d) => {
        const next = { ...d };
        delete next[productId];
        return next;
      });
    }
  };

  return (
    <>
      {visibleProducts.map((product, idx) => {
        const defaultMode = product.defaultMode === 'pack' ? 'pack' : 'kg';
        const showKg = Boolean(product.allowKg);
        const showPack = Boolean(product.allowPack);
        const showBoth = showKg && showPack;
        const selected = cart[product.id] ?? { mode: defaultMode, qty: 0 };
        const isActive = activeProductId === product.id;
        const priceLine = showBoth
          ? `${money(product.priceKg)}/kg · ${money(product.pricePack)}/${product.unitLabel}`
          : showPack && !showKg
            ? `${money(product.pricePack)}/${product.unitLabel}`
            : `${money(product.priceKg)}/kg`;
        const packWeightLine =
          showPack && product.packWeightKg != null && Number(product.packWeightKg) > 0
            ? `Peso do pacote: ${Number(product.packWeightKg).toLocaleString('pt-BR', { maximumFractionDigits: 3 })} kg`
            : '';
        return (
          <motion.article
            key={product.id}
            className={`product-card ${isActive ? 'active' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => setActiveProductId((prev) => (prev === product.id ? '' : product.id))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setActiveProductId((prev) => (prev === product.id ? '' : product.id));
              }
            }}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.04, duration: 0.24 }}
          >
            <ProductThumb name={product.name} imageUrl={product.image} />
            <div className="product-main">
              <div className="product-top">
                <h2>{product.name}</h2>
                <motion.span animate={{ rotate: isActive ? 180 : 0 }}>
                  <ChevronDown size={18} />
                </motion.span>
              </div>
              <p>{priceLine}</p>
              {packWeightLine ? <p>{packWeightLine}</p> : null}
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
                    {(showKg || showPack) && (
                      <motion.div className="mode-row" layout>
                        {showKg ? (
                          <button type="button" className={`mode-btn ${selected.mode === 'kg' ? 'selected' : ''}`} onClick={() => setMode(product.id, 'kg')}>
                            <Scale size={16} />
                            Kg
                          </button>
                        ) : null}
                        {showPack ? (
                          <button type="button" className={`mode-btn ${selected.mode === 'pack' ? 'selected' : ''}`} onClick={() => setMode(product.id, 'pack')}>
                            <Package size={16} />
                            {product.unitLabel}
                          </button>
                        ) : null}
                      </motion.div>
                    )}
                    <div className="qty-row">
                      <button type="button" className="qty-btn" onClick={() => changeQty(product.id, -1)}>
                        <Minus size={16} />
                      </button>
                      <input
                        className="qty-input"
                        type="text"
                        inputMode={selected.mode === 'pack' ? 'numeric' : 'decimal'}
                        placeholder="0"
                        aria-label={
                          selected.mode === 'pack'
                            ? `Quantidade de ${product.name} em ${product.unitLabel} (somente números inteiros)`
                            : `Quantidade de ${product.name} em kg (use vírgula para decimais, ex.: 0,5)`
                        }
                        value={displayQty(product.id, selected.qty)}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (selected.mode === 'pack') {
                            if (v === '' || /^\d*$/.test(v)) {
                              setQtyDraft((d) => ({ ...d, [product.id]: v }));
                            }
                          } else if (v === '' || /^[\d.,\s]*$/.test(v)) {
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
                        onClick={(e) => e.stopPropagation()}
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
    </>
  );
}
