/**
 * Cadastrar nova loja (comprador) — usado em Lojas e no fluxo de vínculo.
 */
import { useMemo, useState } from 'react';
import * as adminRefApi from '../../api/adminRefApi.js';
import { formatCnpjDisplay, validateCnpjInput } from '../../utils/cnpjFmt.js';
import { formatPhoneDisplay, normalizePhoneDigits } from '../../utils/phoneFmt.js';
import { DuoModal } from './DuoModal.jsx';

const EMPTY = {
  codigo: '',
  fantasia: '',
  razaoSocial: '',
  cnpj: '',
  telefone: '',
  senha: ''
};

/**
 * @param {object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {boolean} props.saving
 * @param {(fn: () => Promise<void>) => void} props.wrapSave
 * @param {(codigo: string, items: object[]) => void | Promise<void>} props.onSaved
 */
export function NovaLojaModal({ open, onClose, saving, wrapSave, onSaved }) {
  const [form, setForm] = useState({ ...EMPTY });
  const cnpjHint = useMemo(() => {
    const v = validateCnpjInput(form.cnpj);
    if (!String(form.cnpj || '').trim()) {
      return 'Opcional — 14 números (pode colar com pontos: 00.000.000/0001-00).';
    }
    return v.ok ? 'CNPJ completo e válido.' : v.message;
  }, [form.cnpj]);
  const cnpjInvalid = useMemo(() => {
    const v = validateCnpjInput(form.cnpj);
    return String(form.cnpj || '').trim() !== '' && !v.ok;
  }, [form.cnpj]);

  const reset = () => {
    setForm({ ...EMPTY });
    onClose();
  };

  const onSubmit = () =>
    wrapSave(async () => {
      const codigo = String(form.codigo || '').trim();
      if (!codigo) throw new Error('Código da loja é obrigatório.');
      if (!String(form.senha || '').trim()) {
        throw new Error('Defina uma senha — o comprador precisa dela para entrar.');
      }
      const cnpjCheck = validateCnpjInput(form.cnpj);
      if (!cnpjCheck.ok) throw new Error(cnpjCheck.message);

      const { items } = await adminRefApi.bulkSaveClientes([
        {
          codigo,
          fantasia: form.fantasia || '',
          razaoSocial: form.razaoSocial || form.fantasia || '',
          cnpj: cnpjCheck.digits,
          telefone: normalizePhoneDigits(form.telefone),
          senha: String(form.senha).trim()
        }
      ]);
      const savedCodigo = codigo;
      reset();
      await onSaved(savedCodigo, items || []);
    });

  return (
    <DuoModal
      open={open}
      onClose={reset}
      title="Nova loja"
      footer={
        <>
          <button type="button" className="duo-btn duo-btn--ghost" onClick={reset}>
            Cancelar
          </button>
          <button
            type="button"
            className="duo-btn duo-btn--primary"
            disabled={saving || cnpjInvalid}
            onClick={onSubmit}
          >
            Salvar loja
          </button>
        </>
      }
    >
      <p className="form-hint">Depois vincule a um empenho em Empenhos → Vincular loja.</p>
      <div className="duo-modal-form">
        <label>
          Código da loja
          <input
            className="duo-input"
            value={form.codigo}
            onChange={(e) => setForm((f) => ({ ...f, codigo: e.target.value }))}
            placeholder="Ex: 488"
          />
        </label>
        <label>
          Nome fantasia
          <input
            className="duo-input"
            value={form.fantasia}
            onChange={(e) => setForm((f) => ({ ...f, fantasia: e.target.value }))}
          />
        </label>
        <label>
          Razão social
          <input
            className="duo-input"
            value={form.razaoSocial}
            onChange={(e) => setForm((f) => ({ ...f, razaoSocial: e.target.value }))}
          />
        </label>
        <label>
          CNPJ (opcional)
          <input
            className="duo-input"
            value={form.cnpj}
            onChange={(e) => setForm((f) => ({ ...f, cnpj: formatCnpjDisplay(e.target.value) }))}
            placeholder="00.000.000/0001-00"
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={cnpjInvalid}
            aria-describedby="nova-loja-cnpj-hint"
          />
          <span
            id="nova-loja-cnpj-hint"
            className={`form-hint${cnpjInvalid ? ' field-error' : ''}`}
            style={{ display: 'block', marginTop: 6 }}
          >
            {cnpjHint}
          </span>
        </label>
        <label>
          Telefone (opcional)
          <input
            className="duo-input"
            value={form.telefone}
            onChange={(e) => setForm((f) => ({ ...f, telefone: formatPhoneDisplay(e.target.value) }))}
          />
        </label>
        <label>
          Senha do comprador
          <input
            className="duo-input"
            type="password"
            value={form.senha}
            onChange={(e) => setForm((f) => ({ ...f, senha: e.target.value }))}
            minLength={6}
          />
        </label>
      </div>
    </DuoModal>
  );
}
