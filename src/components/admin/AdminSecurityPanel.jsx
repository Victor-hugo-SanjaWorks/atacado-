/**
 * Senha do administrador e criação de admins globais.
 */
import { Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import * as adminApi from '../../api/adminApi.js';
import { formatApiError } from '../../utils/apiError.js';
import { ADMIN_TOOLTIPS } from '../../content/adminTooltips.js';
import { HelpTip } from '../HelpTip.jsx';
import { AdminTabGuide } from './AdminTabGuide.jsx';
import { ADMIN_SENHAS_HELP } from '../../content/adminHelpContent.js';

export function AdminSecurityPanel() {
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [newPw2, setNewPw2] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  const [admins, setAdmins] = useState([]);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [teamMsg, setTeamMsg] = useState('');
  const [teamErr, setTeamErr] = useState('');
  const [teamSaving, setTeamSaving] = useState(false);

  const loadAdmins = async () => {
    const res = await adminApi.fetchAdminUsers();
    setAdmins(res.items || []);
  };

  useEffect(() => {
    loadAdmins().catch(() => {});
  }, []);

  const saveAdminPassword = async (e) => {
    e.preventDefault();
    setPwErr('');
    setPwMsg('');
    if (newPw !== newPw2) {
      setPwErr('A senha nova e a confirmação não são iguais.');
      return;
    }
    setPwSaving(true);
    try {
      await adminApi.changeAdminPassword(currentPw, newPw);
      setPwMsg('Sua senha de administrador foi atualizada.');
      setCurrentPw('');
      setNewPw('');
      setNewPw2('');
    } catch (err) {
      setPwErr(formatApiError(err, 'Não foi possível alterar a senha.'));
    } finally {
      setPwSaving(false);
    }
  };

  const createAdmin = async (e) => {
    e.preventDefault();
    setTeamErr('');
    setTeamMsg('');
    const email = newAdminEmail.trim().toLowerCase();
    const password = newAdminPassword.trim();
    if (!email) {
      setTeamErr('Informe o e-mail do novo administrador.');
      return;
    }
    if (password.length < 6) {
      setTeamErr('A senha inicial deve ter no mínimo 6 caracteres.');
      return;
    }
    setTeamSaving(true);
    try {
      const res = await adminApi.createAdminUser({
        email,
        name: newAdminName.trim(),
        password
      });
      setAdmins(res.items || []);
      setNewAdminEmail('');
      setNewAdminName('');
      setNewAdminPassword('');
      setTeamMsg('Novo administrador criado. Ele já pode entrar com esse e-mail e senha.');
    } catch (err) {
      setTeamErr(formatApiError(err, 'Não foi possível criar o administrador.'));
    } finally {
      setTeamSaving(false);
    }
  };

  return (
    <div className="admin-security-panel">
      <AdminTabGuide
        title="Acesso administrador"
        subtitle="Altere sua senha de entrada no painel. Senhas das lojas são cadastradas em Lojas."
        quickSteps={['Informe a senha atual.', 'Digite e confirme a senha nova.', 'Salve.']}
        helpContent={ADMIN_SENHAS_HELP}
      />

      <form className="admin-security-card duo-card" onSubmit={saveAdminPassword}>
        <h3>
          <Lock size={18} aria-hidden /> Minha senha
          <HelpTip text={ADMIN_TOOLTIPS.minhaSenhaNova} />
        </h3>
        <label>
          Senha atual
          <HelpTip text={ADMIN_TOOLTIPS.minhaSenhaAtual} />
          <input
            className="duo-input"
            type="password"
            autoComplete="current-password"
            value={currentPw}
            onChange={(e) => setCurrentPw(e.target.value)}
            required
          />
        </label>
        <label>
          Senha nova
          <input
            className="duo-input"
            type="password"
            autoComplete="new-password"
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
            minLength={6}
            required
          />
        </label>
        <label>
          Confirmar senha nova
          <HelpTip text={ADMIN_TOOLTIPS.senhaLojaConfirmar} />
          <input
            className="duo-input"
            type="password"
            autoComplete="new-password"
            value={newPw2}
            onChange={(e) => setNewPw2(e.target.value)}
            minLength={6}
            required
          />
        </label>
        {pwErr ? <p className="form-error">{pwErr}</p> : null}
        {pwMsg ? <p className="form-hint admin-security-ok">{pwMsg}</p> : null}
        <button type="submit" className="duo-btn duo-btn--primary" disabled={pwSaving}>
          {pwSaving ? 'Salvando…' : 'Atualizar minha senha'}
        </button>
      </form>

      <form className="admin-security-card duo-card" onSubmit={createAdmin}>
        <h3>Admins globais</h3>
        <p className="form-hint">Vendedores ou gestores que entram em /admin/login com e-mail e senha.</p>
        <label>
          Nome
          <input className="duo-input" value={newAdminName} onChange={(e) => setNewAdminName(e.target.value)} />
        </label>
        <label>
          E-mail
          <input
            className="duo-input"
            type="email"
            autoComplete="off"
            value={newAdminEmail}
            onChange={(e) => setNewAdminEmail(e.target.value)}
            required
          />
        </label>
        <label>
          Senha inicial
          <input
            className="duo-input"
            type="password"
            autoComplete="new-password"
            minLength={6}
            value={newAdminPassword}
            onChange={(e) => setNewAdminPassword(e.target.value)}
            required
          />
        </label>
        {teamErr ? <p className="form-error">{teamErr}</p> : null}
        {teamMsg ? <p className="form-hint admin-security-ok">{teamMsg}</p> : null}
        <button type="submit" className="duo-btn duo-btn--primary" disabled={teamSaving}>
          {teamSaving ? 'Criando…' : 'Criar administrador'}
        </button>
        <div className="confirm-list">
          {admins.map((a) => (
            <div key={a.id} className="confirm-item">
              <span>
                {a.email} {a.active ? '(ativo)' : '(inativo)'}
              </span>
              <button
                type="button"
                className="ghost-btn"
                onClick={async () => {
                  setTeamErr('');
                  try {
                    const res = await adminApi.updateAdminUser(a.id, { active: !a.active });
                    setAdmins(res.items || []);
                    setTeamMsg(a.active ? 'Administrador desativado.' : 'Administrador reativado.');
                  } catch (err) {
                    setTeamErr(formatApiError(err, 'Falha ao atualizar administrador.'));
                  }
                }}
              >
                {a.active ? 'Desativar' : 'Ativar'}
              </button>
              <button
                type="button"
                className="ghost-btn"
                onClick={async () => {
                  setTeamErr('');
                  setTeamMsg('');
                  const next = window.prompt(`Nova senha para ${a.email}:`);
                  if (!next) return;
                  if (next.length < 6) {
                    setTeamErr('Senha deve ter no mínimo 6 caracteres.');
                    return;
                  }
                  try {
                    await adminApi.resetAdminUserPassword(a.id, next);
                    setTeamMsg(`Senha redefinida para ${a.email}.`);
                  } catch (err) {
                    setTeamErr(formatApiError(err, 'Falha ao redefinir senha.'));
                  }
                }}
              >
                Resetar senha
              </button>
            </div>
          ))}
        </div>
      </form>
    </div>
  );
}
