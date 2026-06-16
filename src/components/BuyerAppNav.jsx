/**
 * Navegação global do comprador — permite mudar de tela sem deslogar.
 */
import {
  ArrowLeft,
  ArrowRightLeft,
  ClipboardList,
  Home,
  KeyRound,
  RefreshCw,
  ShoppingCart
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/** @typedef {'inicio'|'comprar'|'trocas'|'pedidos'|'funcionarios'} BuyerNavId */

/**
 * @param {object} props
 * @param {BuyerNavId} props.current
 * @param {boolean} [props.sticky]
 * @param {boolean} [props.showBack]
 * @param {boolean} [props.showSwitchAccount]
 */
export function BuyerAppNav({
  current,
  sticky = false,
  showBack = false,
  showSwitchAccount = true
}) {
  const navigate = useNavigate();
  const { role, logout } = useAuth();
  const isGerente = role === 'store_admin';

  /** @type {{ id: BuyerNavId, label: string, icon: import('lucide-react').LucideIcon, to: string }[]} */
  const items = [
    { id: 'inicio', label: 'Início', icon: Home, to: '/fluxo' },
    { id: 'comprar', label: 'Comprar', icon: ShoppingCart, to: '/produtos?fluxo=comprar' },
    { id: 'trocas', label: 'Trocas', icon: ArrowRightLeft, to: '/produtos?fluxo=trocas' },
    { id: 'pedidos', label: 'Pedidos', icon: ClipboardList, to: '/meus-pedidos' }
  ];
  if (isGerente) {
    items.push({ id: 'funcionarios', label: 'Equipe', icon: KeyRound, to: '/loja/usuarios' });
  }

  const go = (to, id) => {
    if (id === current) return;
    navigate(to);
  };

  const switchAccount = async () => {
    await logout();
    navigate('/login', { state: { fromSwitch: true } });
  };

  return (
    <nav
      className={`buyer-app-nav glass-soft ${sticky ? 'buyer-app-nav--sticky' : ''}`}
      aria-label="Navegação do comprador"
    >
      <div className="buyer-app-nav-top">
        {showBack ? (
          <button type="button" className="buyer-app-nav-back ghost-link-btn" onClick={() => navigate('/fluxo')}>
            <ArrowLeft size={16} aria-hidden />
            Voltar ao início
          </button>
        ) : null}
        {showSwitchAccount ? (
          <button type="button" className="buyer-app-nav-switch ghost-link-btn" onClick={switchAccount}>
            <RefreshCw size={14} aria-hidden />
            Trocar de conta
          </button>
        ) : null}
      </div>
      <div className="buyer-app-nav-pills" role="tablist" aria-label="Seções do app">
        {items.map((item) => {
          const Icon = item.icon;
          const active = current === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              className={`buyer-app-nav-pill ${active ? 'buyer-app-nav-pill--active' : ''}`}
              aria-selected={active}
              aria-current={active ? 'page' : undefined}
              onClick={() => go(item.to, item.id)}
            >
              <Icon size={15} aria-hidden />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
