import { ShieldCheck, UserCog } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BuyerAppNav } from '../components/BuyerAppNav.jsx';
import * as buyerApi from '../api/buyerApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatApiError } from '../utils/apiError.js';

export default function StoreUsersPage() {
  const navigate = useNavigate();
  const { loading, role } = useAuth();
  const [items, setItems] = useState([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [userRole, setUserRole] = useState('store_attendant');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const res = await buyerApi.fetchStoreUsers();
    setItems(res.items || []);
  };

  useEffect(() => {
    if (loading) return;
    if (role !== 'store_admin') {
      navigate('/fluxo', { replace: true });
      return;
    }
    load().catch((e) => setErr(formatApiError(e, 'Falha ao carregar usuários da loja.')));
  }, [loading, role, navigate]);

  const create = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setSaving(true);
    try {
      const res = await buyerApi.createStoreUser({ name, email, phone, role: userRole, password });
      setItems(res.items || []);
      setName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setMsg('Usuário criado com sucesso.');
    } catch (e2) {
      setErr(formatApiError(e2, 'Não foi possível criar o usuário.'));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (item) => {
    try {
      const res = await buyerApi.updateStoreUser(item.id, { active: !item.active });
      setItems(res.items || []);
    } catch (e) {
      window.alert(formatApiError(e, 'Falha ao atualizar usuário.'));
    }
  };

  const resetPassword = async (item) => {
    const next = window.prompt(`Nova senha para ${item.name || item.email || item.phone}:`);
    if (!next) return;
    try {
      await buyerApi.resetStoreUserPassword(item.id, next);
      setMsg(`Senha redefinida para ${item.name || item.email || item.phone}.`);
      setErr('');
    } catch (e) {
      setErr(formatApiError(e, 'Falha ao redefinir senha.'));
    }
  };

  if (loading || role !== 'store_admin') return null;

  return (
    <main className="premium-container">
      <section className="glass-card animate-fade-in">
        <BuyerAppNav current="funcionarios" showBack />

        <header className="buyer-orders-head">
          <h1>Funcionários da loja</h1>
          <p className="form-hint">
            Crie atendentes (compradores) e outros gerentes da sua loja. E-mail e telefone de login são únicos em todo o sistema — não podem repetir em outra loja.
          </p>
        </header>

        <form className="form-grid" onSubmit={create}>
          <label className="cnpj-label">
            Nome
            <input className="cnpj-input" value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label className="cnpj-label">
            E-mail (opcional)
            <input className="cnpj-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="cnpj-label">
            Telefone (opcional)
            <input className="cnpj-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
          <label className="cnpj-label">
            Perfil
            <select className="cnpj-input" value={userRole} onChange={(e) => setUserRole(e.target.value)}>
              <option value="store_attendant">Atendente (comprador)</option>
              <option value="store_admin">Gerente (admin da loja)</option>
            </select>
          </label>
          <label className="cnpj-label">
            Senha inicial
            <input className="cnpj-input" type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          {err ? <p className="form-error">{err}</p> : null}
          {msg ? <p className="form-hint profile-email-ok">{msg}</p> : null}
          <button className="confirm-btn" type="submit" disabled={saving}>
            {saving ? 'Salvando...' : 'Criar usuário'}
          </button>
        </form>

        <div className="confirm-list" style={{ marginTop: 16 }}>
          {items.map((item) => (
            <div key={item.id} className="confirm-item">
              <span>
                {item.role === 'store_admin' ? <ShieldCheck size={14} /> : <UserCog size={14} />} {item.name} -{' '}
                {item.email || item.phone}
              </span>
              <button type="button" className="ghost-btn" onClick={() => toggleActive(item)}>
                {item.active ? 'Desativar' : 'Ativar'}
              </button>
              <button type="button" className="ghost-btn" onClick={() => resetPassword(item)}>
                Resetar senha
              </button>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
