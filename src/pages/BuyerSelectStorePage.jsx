/**
 * Escolha de loja quando o mesmo login + senha identifica mais de uma unidade.
 */
import { ArrowRight, Store } from 'lucide-react';
import { motion } from 'framer-motion';
import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import * as authApi from '../api/authApi.js';
import { TapButton } from '../components/TapButton.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatApiError } from '../utils/apiError.js';
import { saveDeviceAccount } from '../utils/deviceAccounts.js';

export default function BuyerSelectStorePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { refresh } = useAuth();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const login = location.state?.login;
  const password = location.state?.password;
  const options = location.state?.options;
  const remember = location.state?.remember !== false;

  if (!login || !password || !Array.isArray(options) || options.length === 0) {
    return <Navigate to="/login" replace />;
  }

  const onSelect = async (opt) => {
    const clienteCodigo = String(opt.clienteCodigo || opt.refCodigo || '');
    setError('');
    setLoading(true);
    try {
      const res = await authApi.selectCompradorLoja(login, password, clienteCodigo);
      await refresh();
      if (remember) {
        saveDeviceAccount({
          login: String(login).trim(),
          password,
          label: opt.fantasia || opt.razaoSocial || clienteCodigo,
          fantasia: opt.fantasia || '',
          cnpj: opt.cnpj || '',
          refCodigo: clienteCodigo,
          role: res.user?.role || 'store_admin'
        });
      }
      navigate('/fluxo');
    } catch (err) {
      setError(formatApiError(err, 'Não foi possível entrar.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="premium-container">
      <motion.section className="glass-card animate-fade-in" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
        <header className="login-header">
          <h1>Qual loja?</h1>
          <p>Este login está vinculado a mais de uma unidade. Selecione a loja correta.</p>
        </header>

        <motion.div
          className="form-grid store-select-list"
          initial="hidden"
          animate="visible"
          variants={{ visible: { transition: { staggerChildren: 0.06 } } }}
        >
          {options.map((opt) => (
            <motion.div
              key={opt.clienteCodigo}
              variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }}
            >
              <TapButton
                className="login-choice-btn buyer store-option"
                disabled={loading}
                onPress={() => onSelect(opt)}
              >
                <div className="login-choice-copy">
                  <strong>{opt.fantasia || opt.razaoSocial}</strong>
                  <span>Cód. {opt.clienteCodigo}</span>
                </div>
                <div className="login-choice-arrow">
                  <Store size={18} aria-hidden />
                  <ArrowRight size={18} aria-hidden />
                </div>
              </TapButton>
            </motion.div>
          ))}
        </motion.div>

        {error ? <p className="form-error">{error}</p> : null}
        <button type="button" className="ghost-btn" onClick={() => navigate('/login')}>
          Voltar
        </button>
      </motion.section>
    </main>
  );
}
