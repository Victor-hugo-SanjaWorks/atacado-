/**
 * Login temporário durante manutenção — remover rota /acesso-manutencao quando não precisar mais.
 */
import { ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as authApi from '../api/authApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatApiError } from '../utils/apiError.js';
import logoAtacado from '/Logo_atacado.jpg';

export default function MaintAccessPage() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [tab, setTab] = useState('comprador');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (tab === 'comprador') {
        await authApi.loginComprador(login.trim(), password);
        await refresh();
        navigate('/fluxo', { replace: true });
      } else {
        await authApi.loginAdmin(login.trim(), password);
        await refresh();
        navigate('/admin', { replace: true });
      }
    } catch (err) {
      setError(formatApiError(err, 'Login ou senha incorretos.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="premium-container">
      <motion.section className="glass-card animate-fade-in maint-access-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <header className="login-header">
          <div className="logo-tile">
            <img src={logoAtacado} alt="Logo Atacado" className="logo-image" />
          </div>
          <h1>Acesso da equipe</h1>
          <p>Credenciais temporárias enquanto o sistema atualiza</p>
        </header>

        <div className="maint-access-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            className={tab === 'comprador' ? 'maint-access-tab maint-access-tab--on' : 'maint-access-tab'}
            aria-selected={tab === 'comprador'}
            onClick={() => {
              setTab('comprador');
              setError('');
            }}
          >
            Comprador
          </button>
          <button
            type="button"
            role="tab"
            className={tab === 'admin' ? 'maint-access-tab maint-access-tab--on' : 'maint-access-tab'}
            aria-selected={tab === 'admin'}
            onClick={() => {
              setTab('admin');
              setError('');
            }}
          >
            Admin / vendedor
          </button>
        </div>

        <form className="form-grid" onSubmit={onSubmit}>
          <label className="cnpj-label">
            Login
            <input
              className="cnpj-input"
              type="text"
              autoComplete="username"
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

          <motion.button className="login-choice-btn buyer cnpj-submit" type="submit" disabled={submitting} whileTap={{ scale: 0.98 }}>
            <div className="login-choice-copy">
              <strong>{submitting ? 'Entrando…' : 'Entrar'}</strong>
            </div>
            <div className="login-choice-arrow">
              <ArrowRight size={18} />
            </div>
          </motion.button>
        </form>

        <p className="form-hint login-admin-link">
          <Link to="/">Voltar à tela de atualização</Link>
        </p>
      </motion.section>
    </main>
  );
}
