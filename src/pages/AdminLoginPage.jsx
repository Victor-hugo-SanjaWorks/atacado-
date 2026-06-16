/**
 * Login administrativo — credenciais vão ao backend; cookie httpOnly guarda sessão.
 */
import { ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as authApi from '../api/authApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatApiError } from '../utils/apiError.js';
import logoAtacado from '/Logo_atacado.jpg';
const isStoreSession = (role) => role === 'buyer' || role === 'store_admin' || role === 'store_attendant';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const { refresh, loading, role } = useAuth();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (role === 'admin') navigate('/admin', { replace: true });
    if (isStoreSession(role)) navigate('/fluxo', { replace: true });
  }, [loading, role, navigate]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await authApi.loginAdmin(login.trim(), password);
      await refresh();
      navigate('/admin');
    } catch (err) {
      setError(formatApiError(err, 'Falha no login.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="premium-container">
        <p className="empty-catalog">Carregando...</p>
      </main>
    );
  }

  return (
    <main className="premium-container">
      <section className="glass-card animate-fade-in">
        <header className="login-header">
          <div className="logo-tile">
            <img src={logoAtacado} alt="Logo Atacado" className="logo-image" />
          </div>
          <h1>Admin</h1>
          <p>Login e senha do painel</p>
        </header>

        <form className="form-grid" onSubmit={onSubmit}>
          <label className="cnpj-label">
            Login
            <input
              className="cnpj-input"
              type="text"
              name="username"
              inputMode="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Admin"
              value={login}
              onChange={(e) => {
                setLogin(e.target.value);
                setError('');
              }}
              required
            />
          </label>
          <label className="cnpj-label">
            Senha
            <input
              className="cnpj-input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError('');
              }}
              required
            />
          </label>

          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}

          <button
            className="login-choice-btn admin cnpj-submit"
            type="submit"
            disabled={submitting}
          >
            <div className="login-choice-copy">
              <strong>{submitting ? 'Entrando…' : 'Entrar'}</strong>
              <span>Acesso ao painel de produtos e pedidos</span>
            </div>
            <div className="login-choice-arrow">
              <ArrowRight size={18} />
            </div>
          </button>
        </form>

        <div className="flow-actions-row" style={{ marginTop: 12 }}>
          <Link to="/login" className="ghost-link-btn">
            Voltar
          </Link>
        </div>
      </section>
    </main>
  );
}
