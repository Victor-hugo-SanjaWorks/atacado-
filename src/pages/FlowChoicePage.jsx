/**
 * Escolha Comprar vs Trocas — passa intenção via query string (sem localStorage).
 */
import { ArrowRightLeft, Building2, ClipboardList, KeyRound, LogOut, Mail, ShoppingCart } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as buyerApi from '../api/buyerApi.js';
import { BuyerAppNav } from '../components/BuyerAppNav.jsx';
import { TapButton } from '../components/TapButton.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { isValidEmailInput, normalizeEmailInput } from '../utils/emailFmt.js';
import { formatApiError } from '../utils/apiError.js';

const isStoreSession = (role) => role === 'buyer' || role === 'store_admin' || role === 'store_attendant';

function compradorRoleLabel(role) {
  if (role === 'store_admin') return 'Admin — Gerente';
  if (role === 'store_attendant') return 'Comprador · Atendente';
  if (role === 'buyer') return 'Comprador';
  return 'Comprador';
}

export default function FlowChoicePage() {
  const navigate = useNavigate();
  const { loading, role, client, user, logout, refresh } = useAuth();
  const displayClient = client;
  const [emailDraft, setEmailDraft] = useState('');
  const [emailMsg, setEmailMsg] = useState('');
  const [emailErr, setEmailErr] = useState('');
  const [emailSaving, setEmailSaving] = useState(false);
  const [senhaAtual, setSenhaAtual] = useState('');
  const [senhaNova, setSenhaNova] = useState('');
  const [senhaNova2, setSenhaNova2] = useState('');
  const [senhaMsg, setSenhaMsg] = useState('');
  const [senhaErr, setSenhaErr] = useState('');
  const [senhaSaving, setSenhaSaving] = useState(false);

  const placeholderLojaEmail = (em) => /^loja_\d+@atacado\.local$/i.test(String(em || ''));

  useEffect(() => {
    if (role === 'store_attendant') {
      const em = user?.email && !placeholderLojaEmail(user.email) ? user.email : '';
      setEmailDraft(em ? normalizeEmailInput(em) : '');
      return;
    }
    if (role === 'store_admin') {
      const em =
        (user?.email && !placeholderLojaEmail(user.email) ? user.email : null) ||
        client?.email ||
        '';
      setEmailDraft(em ? normalizeEmailInput(em) : '');
      return;
    }
    setEmailDraft(client?.email ? normalizeEmailInput(client.email) : '');
  }, [client?.email, user?.email, role]);

  useEffect(() => {
    if (loading) return;
    if (role === 'admin') {
      navigate('/admin', { replace: true });
      return;
    }
    if (!isStoreSession(role)) {
      navigate('/login', { replace: true });
    }
  }, [loading, role, navigate]);

  const logoff = async () => {
    await logout();
    navigate('/login');
  };

  const trocaEmpresa = async () => {
    await logout();
    navigate('/login', { state: { fromSwitch: true } });
  };

  const chooseFlow = (mode) => {
    navigate(`/produtos?fluxo=${encodeURIComponent(mode)}`);
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setSenhaErr('');
    setSenhaMsg('');
    if (senhaNova !== senhaNova2) {
      setSenhaErr('A senha nova e a confirmação não são iguais.');
      return;
    }
    if (senhaNova.length < 6) {
      setSenhaErr('Use pelo menos 6 caracteres na senha nova.');
      return;
    }
    setSenhaSaving(true);
    try {
      await buyerApi.changeBuyerPassword(senhaAtual, senhaNova);
      setSenhaAtual('');
      setSenhaNova('');
      setSenhaNova2('');
      setSenhaMsg('Senha alterada. Use a nova senha na próxima vez que entrar.');
    } catch (err) {
      setSenhaErr(formatApiError(err, 'Não foi possível alterar a senha.'));
    } finally {
      setSenhaSaving(false);
    }
  };

  const saveEmail = async (e) => {
    e.preventDefault();
    setEmailErr('');
    setEmailMsg('');
    const trimmed = emailDraft.trim();
    if (trimmed && !isValidEmailInput(trimmed)) {
      setEmailErr('Digite um e-mail válido (ex.: voce@empresa.com).');
      return;
    }
    setEmailSaving(true);
    try {
      const res = await buyerApi.updateBuyerEmail(trimmed);
      await refresh();
      const saved =
        role === 'store_attendant'
          ? res.user?.email
          : res.client?.email || res.user?.email;
      setEmailMsg(
        saved
          ? 'E-mail salvo. Você já pode entrar com ele na próxima vez.'
          : 'E-mail removido.'
      );
    } catch (err) {
      setEmailErr(formatApiError(err, 'Não foi possível salvar o e-mail.'));
    } finally {
      setEmailSaving(false);
    }
  };

  const showEmailCard = Boolean(client?.refCodigo);

  if (loading) {
    return (
      <main className="premium-container">
        <p className="empty-catalog">Carregando…</p>
      </main>
    );
  }

  if (!isStoreSession(role)) return null;

  return (
    <main className="premium-container">
      <section className="glass-card animate-fade-in">
        <header className="login-header">
          <h1>Como deseja seguir?</h1>
          <p>Comprador — escolha o tipo de atendimento</p>
          {displayClient && (
            <p className="session-banner">
              <Building2 size={14} aria-hidden />
              <span>{displayClient.fantasia || displayClient.razaoSocial}</span>
              <span className={`role-badge ${role === 'store_admin' ? 'role-badge--gerente' : ''}`}>
                {compradorRoleLabel(role)}
              </span>
            </p>
          )}
          {displayClient ? (
            <p className="form-hint session-store-detail">
              Loja: <strong>{displayClient.fantasia || displayClient.razaoSocial}</strong>
              {displayClient.refCodigo ? ` · Cód. ${displayClient.refCodigo}` : ''}
              {displayClient.cnpj ? ` · CNPJ ${displayClient.cnpj}` : ''}
            </p>
          ) : null}
        </header>

        <BuyerAppNav current="inicio" showSwitchAccount={false} />

        <div className="flow-actions-row">
          <button type="button" className="ghost-link-btn" onClick={trocaEmpresa}>
            Trocar de conta
          </button>
          <button type="button" className="logoff-btn flow-logoff" onClick={logoff}>
            <LogOut size={16} />
            Sair
          </button>
        </div>

        <div className="flow-choice-grid flow-choice-grid--3">
          <TapButton className="flow-card" onPress={() => chooseFlow('comprar')}>
            <ShoppingCart size={26} aria-hidden />
            <strong>Comprar</strong>
            <span>Novo pedido de compra</span>
          </TapButton>

          <TapButton className="flow-card" onPress={() => chooseFlow('trocas')}>
            <ArrowRightLeft size={26} aria-hidden />
            <strong>Trocas</strong>
            <span>Registrar troca de itens</span>
          </TapButton>

          <TapButton className="flow-card" onPress={() => navigate('/meus-pedidos')}>
            <ClipboardList size={26} aria-hidden />
            <strong>Meus pedidos</strong>
            <span>Ver histórico e repetir compra</span>
          </TapButton>
          {role === 'store_admin' ? (
            <TapButton className="flow-card" onPress={() => navigate('/loja/usuarios')}>
              <KeyRound size={26} aria-hidden />
              <strong>Funcionários da loja</strong>
              <span>Criar atendentes e outros gerentes</span>
            </TapButton>
          ) : null}
        </div>

        {user ? (
          <p className="form-hint">
            <strong>{user.name || user.email || user.phone || 'Comprador'}</strong>
            {' · '}
            <span className={role === 'store_admin' ? 'role-badge role-badge--gerente role-badge--inline' : ''}>
              {compradorRoleLabel(role)}
            </span>
          </p>
        ) : null}

        {showEmailCard ? (
          <form className="profile-email-card profile-password-card" onSubmit={savePassword}>
            <div className="profile-email-head">
              <KeyRound size={18} aria-hidden />
              <div>
                <strong>Alterar minha senha</strong>
                <span>Informe a senha atual e escolha uma nova.</span>
              </div>
            </div>
            <label className="cnpj-label profile-email-field">
              Senha atual
              <input
                className="cnpj-input"
                type="password"
                autoComplete="current-password"
                value={senhaAtual}
                onChange={(ev) => {
                  setSenhaAtual(ev.target.value);
                  setSenhaErr('');
                  setSenhaMsg('');
                }}
                required
              />
            </label>
            <label className="cnpj-label profile-email-field">
              Senha nova
              <input
                className="cnpj-input"
                type="password"
                autoComplete="new-password"
                value={senhaNova}
                onChange={(ev) => {
                  setSenhaNova(ev.target.value);
                  setSenhaErr('');
                  setSenhaMsg('');
                }}
                minLength={6}
                required
              />
            </label>
            <label className="cnpj-label profile-email-field">
              Confirmar senha nova
              <input
                className="cnpj-input"
                type="password"
                autoComplete="new-password"
                value={senhaNova2}
                onChange={(ev) => {
                  setSenhaNova2(ev.target.value);
                  setSenhaErr('');
                  setSenhaMsg('');
                }}
                minLength={6}
                required
              />
            </label>
            {senhaErr ? <p className="form-error">{senhaErr}</p> : null}
            {senhaMsg ? <p className="form-hint profile-email-ok">{senhaMsg}</p> : null}
            <button type="submit" className="ghost-btn profile-email-save" disabled={senhaSaving}>
              {senhaSaving ? 'Salvando…' : 'Atualizar senha'}
            </button>
          </form>
        ) : null}

        {showEmailCard ? (
          <form className="profile-email-card" onSubmit={saveEmail}>
            <div className="profile-email-head">
              <Mail size={18} aria-hidden />
              <div>
                <strong>{role === 'store_admin' ? 'E-mail da loja' : 'E-mail para login'}</strong>
                <span>
                  {role === 'store_admin'
                    ? 'Contato da loja. Para entrar no app, use o CNPJ cadastrado.'
                    : role === 'store_attendant'
                      ? 'Seu e-mail pessoal para entrar no app (não use CNPJ).'
                      : 'Cadastre seu e-mail para poder usá-lo como login.'}
                </span>
              </div>
            </div>
            <label className="cnpj-label profile-email-field">
              Seu e-mail
              <input
                className="cnpj-input"
                type="email"
                autoComplete="email"
                placeholder="voce@empresa.com"
                value={emailDraft}
                onChange={(ev) => {
                  setEmailDraft(normalizeEmailInput(ev.target.value));
                  setEmailErr('');
                  setEmailMsg('');
                }}
              />
            </label>
            {emailErr ? <p className="form-error">{emailErr}</p> : null}
            {emailMsg ? <p className="form-hint profile-email-ok">{emailMsg}</p> : null}
            <button type="submit" className="ghost-btn profile-email-save" disabled={emailSaving}>
              {emailSaving ? 'Salvando…' : client?.email ? 'Atualizar e-mail' : 'Cadastrar e-mail'}
            </button>
          </form>
        ) : null}
      </section>
    </main>
  );
}
