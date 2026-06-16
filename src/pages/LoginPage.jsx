/**
 * Login do comprador — gerente: CNPJ; atendente: e-mail ou telefone.
 */
import { ArrowRight, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import * as authApi from '../api/authApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatApiError } from '../utils/apiError.js';
import { listDeviceAccounts, removeDeviceAccount, saveDeviceAccount } from '../utils/deviceAccounts.js';
import logoAtacado from '/Logo_atacado.jpg';

const isStoreSession = (role) => role === 'buyer' || role === 'store_admin' || role === 'store_attendant';

function roleLabel(role) {
  if (role === 'store_admin') return 'Admin — Gerente';
  if (role === 'store_attendant') return 'Atendente';
  return 'Comprador';
}

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const fromSwitch = Boolean(location.state?.fromSwitch);
  const { loading, role, refresh } = useAuth();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [savedAccounts, setSavedAccounts] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setSavedAccounts(listDeviceAccounts());
  }, []);

  useEffect(() => {
    if (loading) return;
    if (role === 'admin') navigate('/admin', { replace: true });
    else if (isStoreSession(role)) navigate('/fluxo', { replace: true });
  }, [loading, role, navigate]);

  const completeLogin = useCallback(
    async (res, loginValue, passwordValue) => {
      if (res.needsSelection && res.options?.length) {
        navigate('/selecionar-loja', {
          state: {
            login: loginValue.trim(),
            password: passwordValue,
            options: res.options,
            remember
          }
        });
        return;
      }
      await refresh();
      if (remember) {
        saveDeviceAccount({
          login: loginValue.trim(),
          password: passwordValue,
          label: res.client?.fantasia || res.client?.razaoSocial || loginValue.trim(),
          fantasia: res.client?.fantasia || '',
          cnpj: res.client?.cnpj || '',
          refCodigo: res.client?.refCodigo || '',
          role: res.user?.role || ''
        });
        setSavedAccounts(listDeviceAccounts());
      }
      navigate('/fluxo');
    },
    [navigate, refresh, remember]
  );

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await authApi.loginComprador(login.trim(), password);
      await completeLogin(res, login, password);
    } catch (err) {
      setError(formatApiError(err, 'Login ou senha incorretos.'));
    } finally {
      setSubmitting(false);
    }
  };

  const loginSaved = async (account) => {
    setError('');
    setSubmitting(true);
    setLogin(account.login);
    setPassword(account.password);
    try {
      if (account.refCodigo) {
        await authApi.selectCompradorLoja(account.login, account.password, account.refCodigo);
        await refresh();
        if (remember) {
          saveDeviceAccount({
            login: account.login,
            password: account.password,
            label: account.label,
            fantasia: account.fantasia,
            cnpj: account.cnpj,
            refCodigo: account.refCodigo,
            role: account.role
          });
          setSavedAccounts(listDeviceAccounts());
        }
        navigate('/fluxo');
        return;
      }
      const res = await authApi.loginComprador(account.login, account.password);
      await completeLogin(res, account.login, account.password);
    } catch (err) {
      setError(formatApiError(err, 'Não foi possível entrar com este acesso salvo.'));
    } finally {
      setSubmitting(false);
    }
  };

  const forgetSaved = (id, ev) => {
    ev.stopPropagation();
    removeDeviceAccount(id);
    setSavedAccounts(listDeviceAccounts());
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
      <div className="glow glow-top" />
      <div className="glow glow-bottom" />

      <motion.section className="glass-card animate-fade-in" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <header className="login-header">
          <div className="logo-tile">
            <img src={logoAtacado} alt="Logo Atacado" className="logo-image" />
          </div>
          <h1>Atacado Jerônimo</h1>
          <p>Entre como comprador para fazer pedidos</p>
        </header>

        {fromSwitch && savedAccounts.length > 0 ? (
          <p className="form-hint saved-accounts-switch-hint">
            Toque em um acesso salvo abaixo para trocar de conta, ou entre com outro login.
          </p>
        ) : null}

        {savedAccounts.length > 0 ? (
          <div className="saved-accounts-block">
            <p className="form-hint saved-accounts-title">Acessos salvos neste aparelho</p>
            <ul className="saved-accounts-list">
              {savedAccounts.map((acc) => (
                <li key={acc.id}>
                  <button
                    type="button"
                    className="saved-account-btn"
                    disabled={submitting}
                    onClick={() => loginSaved(acc)}
                  >
                    <span className="saved-account-label">
                      {acc.label || acc.login}
                      {acc.refCodigo ? ` · Cód. ${acc.refCodigo}` : ''}
                    </span>
                    {acc.role ? (
                      <span className={`role-badge ${acc.role === 'store_admin' ? 'role-badge--gerente' : ''}`}>
                        {roleLabel(acc.role)}
                      </span>
                    ) : null}
                  </button>
                  <button
                    type="button"
                    className="saved-account-remove"
                    aria-label="Remover acesso salvo"
                    onClick={(ev) => forgetSaved(acc.id, ev)}
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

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
              placeholder="Gerente: CNPJ da loja"
              value={login}
              onChange={(e) => {
                setLogin(e.target.value);
                setError('');
              }}
              aria-invalid={Boolean(error)}
              required
            />
          </label>
          <p className="form-hint">Gerente entra com CNPJ. Atendentes: e-mail ou telefone pessoal.</p>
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
              aria-invalid={Boolean(error)}
              required
            />
          </label>

          <label className="remember-device-label">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            Lembrar neste dispositivo
          </label>
          <p className="form-hint">Senha fica neste aparelho. Use só em dispositivo de confiança.</p>

          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}

          <motion.button
            className="login-choice-btn buyer cnpj-submit"
            type="submit"
            disabled={submitting}
            whileTap={{ scale: 0.98 }}
          >
            <div className="login-choice-copy">
              <strong>{submitting ? 'Entrando…' : 'Entrar'}</strong>
            </div>
            <div className="login-choice-arrow">
              <ArrowRight size={18} />
            </div>
          </motion.button>
        </form>

        <p className="form-hint login-admin-link">
          <Link to="/admin/login">Sou administrador</Link>
        </p>
      </motion.section>
    </main>
  );
}
