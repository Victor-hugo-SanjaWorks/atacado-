/**
 * Acesso da loja: funcionários (lista + criar) + senha do gerente.
 */
import { ClipboardCopy, KeyRound, Plus, Shield, UserCog, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import * as adminApi from '../../api/adminApi.js';
import * as adminRefApi from '../../api/adminRefApi.js';
import { copyTextToClipboard, resolveBuyerLoginForCredentials } from '../../utils/lojaCredentials.js';
import { formatPhoneDisplay, normalizePhoneDigits } from '../../utils/phoneFmt.js';
import { formatApiError } from '../../utils/apiError.js';
import { DuoModal } from './DuoModal.jsx';

/**
 * @param {object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {object|null} props.loja
 * @param {(items: object[]) => void} props.onSaved
 */
export function LojaAcessoModal({ open, onClose, loja, onSaved }) {
  const [senha, setSenha] = useState('');
  const [senha2, setSenha2] = useState('');
  const [senhaSalva, setSenhaSalva] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [copyMsg, setCopyMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [acesso, setAcesso] = useState(/** @type {object|null} */ (null));
  const [loadingFunc, setLoadingFunc] = useState(false);
  const [copyingUserId, setCopyingUserId] = useState('');
  const [novoNome, setNovoNome] = useState('');
  const [novoEmail, setNovoEmail] = useState('');
  const [novoPhone, setNovoPhone] = useState('');
  const [novoSenha, setNovoSenha] = useState('');
  const [criando, setCriando] = useState(false);

  const codigo = loja?.codigo ? String(loja.codigo) : '';
  const label = loja?.fantasia || loja?.razaoSocial || codigo;
  const temSenha = Boolean(loja?.temSenha);
  const {
    email: loginEmail,
    telefone: loginTelefone,
    cnpj: loginCnpj,
    hasIdentifier,
    missingContact
  } = resolveBuyerLoginForCredentials(loja);

  const podeCopiarLoja =
    hasIdentifier &&
    (Boolean(senha.trim()) || Boolean(senhaSalva) || Boolean(acesso?.loja?.canCopyCredenciais));

  const loadAcesso = useCallback(async () => {
    if (!codigo) return;
    setLoadingFunc(true);
    try {
      const data = await adminApi.fetchLojaAcesso(codigo);
      setAcesso(data);
    } catch (e) {
      setErr(formatApiError(e, 'Não foi possível carregar os funcionários.'));
    } finally {
      setLoadingFunc(false);
    }
  }, [codigo]);

  useEffect(() => {
    if (!open || !codigo) return;
    setSenha('');
    setSenha2('');
    setSenhaSalva('');
    setErr('');
    setMsg('');
    setCopyMsg('');
    setNovoNome('');
    setNovoEmail('');
    setNovoPhone('');
    setNovoSenha('');
    loadAcesso();
  }, [open, codigo, loadAcesso]);

  const close = () => {
    setSenha('');
    setSenha2('');
    setSenhaSalva('');
    setErr('');
    setMsg('');
    setCopyMsg('');
    setAcesso(null);
    onClose();
  };

  const reloadList = async () => {
    const { items } = await adminRefApi.fetchRefClientes();
    onSaved(items || []);
    await loadAcesso();
  };

  const senhaOverride = () => {
    const draft = senha.trim();
    if (draft) return draft;
    if (senhaSalva) return senhaSalva;
    return '';
  };

  const onCopiarCredenciaisLoja = async () => {
    setCopyMsg('');
    setErr('');
    if (!hasIdentifier) {
      setErr('Cadastre o CNPJ da loja na planilha antes de copiar credenciais do gerente.');
      return;
    }
    if (!senhaOverride() && !acesso?.loja?.canCopyCredenciais) {
      setErr('Salve a senha da loja antes de copiar (senha antiga sem cópia no sistema).');
      return;
    }
    setBusy(true);
    try {
      const res = await adminApi.copyLojaCredentials(codigo, { passwordOverride: senhaOverride() });
      await copyTextToClipboard(res.text);
      setCopyMsg(`Credenciais do gerente copiadas! ${gerenteLoginHint}`);
    } catch (e) {
      setErr(formatApiError(e, 'Não foi possível copiar.'));
    } finally {
      setBusy(false);
    }
  };

  const onCopiarFuncionario = async (user) => {
    setCopyMsg('');
    setErr('');
    setCopyingUserId(user.id);
    try {
      const res = await adminApi.copyFuncionarioCredentials(codigo, user.id);
      await copyTextToClipboard(res.text);
      setCopyMsg(
        `Credenciais de ${user.name || user.login} copiadas! ${user.loginHint || ''}`.trim()
      );
    } catch (e) {
      setErr(formatApiError(e, 'Não foi possível copiar.'));
    } finally {
      setCopyingUserId('');
    }
  };

  const onCriarFuncionario = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setCopyMsg('');
    const name = novoNome.trim();
    const email = novoEmail.trim();
    const phone = normalizePhoneDigits(novoPhone);
    const password = novoSenha.trim();
    if (!name) {
      setErr('Informe o nome do funcionário.');
      return;
    }
    if (!email && phone.length < 10) {
      setErr('Informe e-mail ou telefone (com DDD) para o login.');
      return;
    }
    if (password.length < 6) {
      setErr('Senha inicial: mínimo de 6 caracteres.');
      return;
    }
    setCriando(true);
    try {
      await adminApi.createLojaFuncionario(codigo, {
        name,
        email: email || undefined,
        phone: phone || undefined,
        password,
        role: 'store_attendant'
      });
      setNovoNome('');
      setNovoEmail('');
      setNovoPhone('');
      setNovoSenha('');
      setMsg('Atendente criado. Login só com e-mail ou telefone — nunca CNPJ.');
      await reloadList();
    } catch (ex) {
      setErr(formatApiError(ex, 'Não foi possível criar o funcionário.'));
    } finally {
      setCriando(false);
    }
  };

  const onSalvar = async () => {
    setErr('');
    setMsg('');
    setCopyMsg('');
    const plain = senha.trim();
    if (!plain) {
      if (senha2.trim()) {
        setErr('Digite a senha nos dois campos ou deixe ambos em branco.');
      }
      return;
    }
    if (senha !== senha2) {
      setErr('As senhas não coincidem.');
      return;
    }
    if (senha.length < 6) {
      setErr('Mínimo de 6 caracteres.');
      return;
    }
    setBusy(true);
    try {
      await adminApi.setClientPassword(codigo, plain);
      setSenhaSalva(plain);
      setSenha('');
      setSenha2('');
      setMsg('Senha salva. Gerente criado/atualizado automaticamente.');
      await reloadList();
    } catch (e) {
      setErr(formatApiError(e, 'Não foi possível salvar.'));
    } finally {
      setBusy(false);
    }
  };

  const onRemover = async () => {
    if (!window.confirm(`Remover a senha da loja ${codigo}? Ninguém conseguirá entrar.`)) return;
    setBusy(true);
    try {
      await adminApi.setClientPassword(codigo, '');
      setMsg('Senha removida.');
      await reloadList();
    } catch (e) {
      setErr(formatApiError(e, 'Não foi possível remover a senha.'));
    } finally {
      setBusy(false);
    }
  };

  const funcionarios = acesso?.funcionarios || [];
  const gerenteLoginHint =
    acesso?.loja?.gerenteLoginHint ||
    (loginCnpj
      ? `Gerente — no campo Login use somente o CNPJ (${loginCnpj}).`
      : 'Gerente: cadastre o CNPJ da loja na planilha para poder entrar.');

  return (
    <DuoModal
      open={open}
      onClose={close}
      title={codigo ? `Loja ${codigo} — funcionários` : 'Funcionários da loja'}
      className="duo-modal--wide"
      footer={
        <>
          <button type="button" className="duo-btn duo-btn--ghost" disabled={busy || criando} onClick={close}>
            Fechar
          </button>
          <button type="button" className="duo-btn duo-btn--ghost" disabled={busy || criando} onClick={onSalvar}>
            {busy ? 'Salvando…' : 'Salvar senha do gerente'}
          </button>
        </>
      }
    >
      <div className="loja-acesso-hierarchy">
        <span className="loja-acesso-hier-item loja-acesso-hier-item--you">
          <Shield size={14} aria-hidden />
          Super Admin (você)
        </span>
        <span className="loja-acesso-hier-sep">→</span>
        <span className="loja-acesso-hier-item">
          Loja <strong>{codigo}</strong>
          {label ? ` — ${label}` : ''}
        </span>
        <span className="loja-acesso-hier-sep">→</span>
        <span className="loja-acesso-hier-item loja-acesso-hier-item--gerente">Gerente</span>
        <span className="loja-acesso-hier-sep">→</span>
        <span className="loja-acesso-hier-item">Atendentes</span>
      </div>

      <section className="loja-acesso-section loja-acesso-section--primary">
        <h3 className="loja-acesso-section-title">
          <Users size={16} aria-hidden />
          Funcionários desta loja
          <span className="loja-acesso-count">{funcionarios.length}</span>
        </h3>
        <p className="form-hint">
          Atendentes entram só com <strong>e-mail ou telefone</strong> + senha (nunca CNPJ). E-mail e telefone são únicos em todo o sistema.
        </p>

        {loadingFunc ? <p className="form-hint">Carregando…</p> : null}

        {!loadingFunc && funcionarios.length > 0 ? (
          <ul className="loja-funcionarios-list">
            {funcionarios.map((user) => {
              const isGerente = user.role === 'store_admin';
              const loginDisplay = user.loginEmail || (user.loginPhone ? formatPhoneDisplay(user.loginPhone) : user.login);
              return (
                <li key={user.id} className={`loja-funcionario-row ${!user.active ? 'loja-funcionario-row--off' : ''}`}>
                  <div className="loja-funcionario-main">
                    <span className="loja-funcionario-icon" aria-hidden>
                      {isGerente ? <Shield size={16} /> : <UserCog size={16} />}
                    </span>
                    <div className="loja-funcionario-info">
                      <strong>{user.name || 'Sem nome'}</strong>
                      <span
                        className={`admin-role-badge ${isGerente ? 'admin-role-badge--gerente' : 'admin-role-badge--atendente'}`}
                      >
                        {user.roleLabel}
                      </span>
                      {!user.active ? <span className="loja-funcionario-off">Inativo</span> : null}
                      <span className="loja-funcionario-login">
                        {user.loginHint ? (
                          <span className="loja-funcionario-login-hint">{user.loginHint}</span>
                        ) : (
                          <>
                            Login: <code>{loginDisplay || '— sem login —'}</code>
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="duo-btn duo-btn--ghost loja-funcionario-copy"
                    disabled={!user.hasLogin || !user.canCopyPassword || copyingUserId === user.id}
                    title={
                      user.loginHint ||
                      (isGerente
                        ? 'Copia link, senha e instruções de login do gerente'
                        : 'Copia link, senha e instruções — atendente usa só e-mail ou telefone')
                    }
                    onClick={() => onCopiarFuncionario(user)}
                  >
                    <ClipboardCopy size={14} />
                    {copyingUserId === user.id ? '…' : 'Copiar'}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}

        {!loadingFunc && funcionarios.length === 0 ? (
          <div className="loja-acesso-empty-box">
            <p><strong>Nenhum funcionário ainda.</strong></p>
            <p className="form-hint">Crie o primeiro atendente abaixo ou salve a senha do gerente (seção seguinte).</p>
          </div>
        ) : null}

        <form className="loja-criar-func-form" onSubmit={onCriarFuncionario}>
          <h4 className="loja-criar-func-title">
            <Plus size={16} aria-hidden />
            Novo atendente
          </h4>
          <div className="loja-criar-func-grid">
            <label>
              Nome
              <input className="duo-input" value={novoNome} onChange={(e) => setNovoNome(e.target.value)} required />
            </label>
            <label>
              E-mail (login)
              <input className="duo-input" type="email" value={novoEmail} onChange={(e) => setNovoEmail(e.target.value)} />
            </label>
            <label>
              Telefone (login)
              <input
                className="duo-input"
                value={novoPhone}
                onChange={(e) => setNovoPhone(formatPhoneDisplay(e.target.value))}
                placeholder="DDD + número"
              />
            </label>
            <label>
              Senha inicial
              <input
                className="duo-input"
                type="password"
                minLength={6}
                value={novoSenha}
                onChange={(e) => setNovoSenha(e.target.value)}
                required
              />
            </label>
          </div>
          <button type="submit" className="duo-btn duo-btn--primary loja-criar-func-btn" disabled={criando || busy}>
            {criando ? 'Criando…' : 'Criar atendente'}
          </button>
        </form>
      </section>

      <section className="loja-acesso-section">
        <h3 className="loja-acesso-section-title">
          <KeyRound size={16} aria-hidden />
          Senha do gerente (login somente com CNPJ)
        </h3>
        <p className={`loja-senha-status ${temSenha ? 'loja-senha-status--ok' : 'loja-senha-status--off'}`}>
          {temSenha ? 'Senha cadastrada' : 'Sem senha — salve abaixo para criar o gerente'}
        </p>
        <p className="loja-senha-login-hint loja-gerente-login-hint">
          <strong>Como entrar (gerente):</strong> {gerenteLoginHint}
        </p>
        <p className="form-hint loja-senha-login-hint">
          {loginCnpj ? <>CNPJ: <strong>{loginCnpj}</strong> · </> : null}
          {loginEmail ? <>E-mail loja: <strong>{loginEmail}</strong> · </> : null}
          {loginTelefone ? <>Tel. loja: <strong>{loginTelefone}</strong></> : null}
          {missingContact ? (
            <span className="form-error-inline"> Cadastre o CNPJ na planilha.</span>
          ) : null}
        </p>
        <div className="loja-acesso-actions">
          <button
            type="button"
            className="duo-btn duo-btn--ghost loja-senha-copy-btn"
            disabled={busy || !podeCopiarLoja}
            title={gerenteLoginHint}
            onClick={onCopiarCredenciaisLoja}
          >
            <ClipboardCopy size={16} />
            Copiar credenciais (gerente)
          </button>
          {temSenha ? (
            <button type="button" className="duo-btn duo-btn--ghost" disabled={busy} onClick={onRemover}>
              Remover senha
            </button>
          ) : null}
        </div>
        <div className="duo-modal-form loja-acesso-senha-form">
          <label>
            Nova senha da loja
            <input
              className="duo-input"
              type="password"
              autoComplete="new-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              minLength={6}
            />
          </label>
          <label>
            Confirmar senha
            <input
              className="duo-input"
              type="password"
              autoComplete="new-password"
              value={senha2}
              onChange={(e) => setSenha2(e.target.value)}
              minLength={6}
            />
          </label>
        </div>
      </section>

      {err ? <p className="form-error">{err}</p> : null}
      {msg ? <p className="form-hint loja-senha-ok">{msg}</p> : null}
      {copyMsg ? <p className="form-hint loja-senha-ok">{copyMsg}</p> : null}
    </DuoModal>
  );
}
