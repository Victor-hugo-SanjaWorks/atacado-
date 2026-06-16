/**
 * Painel admin — 4 áreas: Empenhos (catálogo), Lojas, Pedidos, Acesso.
 */
import { BarChart3, Building2, ClipboardList, KeyRound, Layers, LogOut } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AdminChartsPanel } from '../components/admin/AdminChartsPanel.jsx';
import { AdminOrdersPanel } from '../components/admin/AdminOrdersPanel.jsx';
import { AdminSecurityPanel } from '../components/admin/AdminSecurityPanel.jsx';
import { EmpenhoHub } from '../components/admin/EmpenhoHub.jsx';
import { LojasPanel } from '../components/admin/LojasPanel.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatApiError } from '../utils/apiError.js';

const SECTIONS = [
  {
    id: 'empenhos',
    label: 'Empenhos',
    Icon: Layers,
    desc: 'Catálogo, preços e lojas do contrato'
  },
  {
    id: 'lojas',
    label: 'Lojas',
    Icon: Building2,
    desc: 'Cadastro, telefone e entrega'
  },
  {
    id: 'pedidos',
    label: 'Pedidos',
    Icon: ClipboardList,
    desc: 'Compras registradas'
  },
  {
    id: 'graficos',
    label: 'Gráficos',
    Icon: BarChart3,
    desc: 'Por loja e período'
  },
  {
    id: 'acesso',
    label: 'Acesso',
    Icon: KeyRound,
    desc: 'Senhas admin e lojas'
  }
];

export default function AdminReferencePage() {
  const navigate = useNavigate();
  const { loading, role, logout } = useAuth();
  const [section, setSection] = useState('empenhos');
  const [saving, setSaving] = useState(false);

  const logoff = async () => {
    await logout();
    navigate('/login');
  };

  const wrapSave = useCallback(async (fn) => {
    setSaving(true);
    try {
      await fn();
    } catch (e) {
      window.alert(formatApiError(e, 'Erro ao salvar.'));
    } finally {
      setSaving(false);
    }
  }, []);

  if (loading) return null;
  if (role !== 'admin') return <Navigate to="/admin/login" replace />;

  return (
    <main className="admin-page admin-duo">
      <header className="admin-hero admin-hero--compact">
        <div className="admin-hero-text">
          <p className="eyebrow">Atacado Jerônimo</p>
          <h1>Painel admin</h1>
          <p className="admin-hero-lead">
            Fluxo: cadastre lojas → escolha o empenho → defina produtos e preços (kg e pacote) → o comprador vê o mesmo
            catálogo.
          </p>
        </div>
        <div className="header-actions admin-hero-actions">
          <button type="button" className="admin-link" onClick={logoff} aria-label="Sair">
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <div className="admin-duo-layout">
        <nav className="admin-duo-nav admin-duo-nav--desktop" aria-label="Menu principal">
          {SECTIONS.map((s) => {
            const Icon = s.Icon;
            return (
              <button
                key={s.id}
                type="button"
                className={`admin-duo-nav-item ${section === s.id ? 'admin-duo-nav-item--active' : ''}`}
                onClick={() => setSection(s.id)}
              >
                <Icon size={22} aria-hidden />
                <span>
                  <strong>{s.label}</strong>
                  <small>{s.desc}</small>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="admin-duo-main">
          {section === 'empenhos' && <EmpenhoHub saving={saving} wrapSave={wrapSave} />}
          {section === 'lojas' && <LojasPanel saving={saving} wrapSave={wrapSave} />}
          {section === 'pedidos' && <AdminOrdersPanel />}
          {section === 'graficos' && <AdminChartsPanel />}
          {section === 'acesso' && <AdminSecurityPanel />}
        </div>
      </div>

      <nav className="admin-duo-bottom-nav" aria-label="Menu mobile">
        {SECTIONS.map((s) => {
          const Icon = s.Icon;
          return (
            <button
              key={s.id}
              type="button"
              className={`admin-duo-bottom-nav-item ${section === s.id ? 'admin-duo-bottom-nav-item--active' : ''}`}
              onClick={() => setSection(s.id)}
              aria-current={section === s.id ? 'page' : undefined}
            >
              <Icon size={22} aria-hidden />
              <span>{s.label}</span>
            </button>
          );
        })}
      </nav>
    </main>
  );
}
