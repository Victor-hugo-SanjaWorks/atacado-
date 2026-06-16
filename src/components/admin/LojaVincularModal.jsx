/**
 * Vincular loja a um empenho — selecionar existente (busca integrada) ou cadastrar nova.
 */
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import * as adminRefApi from '../../api/adminRefApi.js';
import { DuoModal } from './DuoModal.jsx';
import { NovaLojaModal } from './NovaLojaModal.jsx';

/**
 * @param {object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {string} props.idEmpenho
 * @param {object[]} props.lojasCadastro
 * @param {(lojas: object[]) => void} props.onLojasRefresh
 * @param {boolean} props.saving
 * @param {(fn: () => Promise<void>) => void} props.wrapSave
 * @param {() => void} [props.onLinked]
 */
export function LojaVincularModal({
  open,
  onClose,
  idEmpenho,
  lojasCadastro,
  onLojasRefresh,
  saving,
  wrapSave,
  onLinked
}) {
  const [query, setQuery] = useState('');
  const [pickedCodigo, setPickedCodigo] = useState('');
  const [razaoNome, setRazaoNome] = useState('');
  const [novaLojaOpen, setNovaLojaOpen] = useState(false);

  const empLabel = idEmpenho || '—';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = lojasCadastro || [];
    if (!q) return list.slice(0, 40);
    return list
      .filter(
        (l) =>
          String(l.codigo).includes(q) ||
          String(l.fantasia || '')
            .toLowerCase()
            .includes(q) ||
          String(l.razaoSocial || '')
            .toLowerCase()
            .includes(q)
      )
      .slice(0, 40);
  }, [lojasCadastro, query]);

  const pickedMeta = lojasCadastro.find((l) => String(l.codigo) === String(pickedCodigo));

  const resetAndClose = () => {
    setQuery('');
    setPickedCodigo('');
    setRazaoNome('');
    onClose();
  };

  const linkLoja = (codigo, nome) =>
    wrapSave(async () => {
      const c = String(codigo || '').trim();
      if (!c) {
        window.alert('Informe o código da loja.');
        return;
      }
      await adminRefApi.bulkSaveClientesEmpenho([
        {
          idEmpenho,
          clienteCodigo: c,
          razaoNome: nome || ''
        }
      ]);
      resetAndClose();
      onLinked?.();
    });

  const onVincularExistente = () => linkLoja(pickedCodigo, razaoNome);

  const pickLoja = (l) => {
    setPickedCodigo(String(l.codigo));
    setQuery(`${l.codigo} — ${l.fantasia || l.razaoSocial || ''}`);
    setRazaoNome(l.fantasia || l.razaoSocial || '');
  };

  return (
    <DuoModal
      open={open}
      onClose={resetAndClose}
      title={`Vincular loja — empenho ${empLabel}`}
      footer={
        <>
          <button type="button" className="duo-btn duo-btn--ghost" onClick={resetAndClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="duo-btn duo-btn--primary"
            disabled={saving || !pickedCodigo}
            onClick={onVincularExistente}
          >
            Vincular ao empenho {empLabel}
          </button>
        </>
      }
    >
      <p className="form-hint">
        A loja verá o catálogo do empenho <strong className="empenho-code">{empLabel}</strong>.
      </p>

      <div className="loja-vincular-actions-top">
        <button type="button" className="duo-btn duo-btn--ghost" onClick={() => setNovaLojaOpen(true)}>
          <Plus size={16} aria-hidden /> Cadastrar nova loja
        </button>
      </div>

      <div className="loja-vincular-select">
          <label>
            Busque pelo código ou nome e clique na loja
            <input
              className="duo-input"
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPickedCodigo('');
              }}
              placeholder="Ex: 488 ou Subway"
              autoComplete="off"
            />
          </label>

          <ul className="loja-pick-list" role="listbox" aria-label="Lojas">
            {filtered.length === 0 ? (
              <li className="loja-pick-empty">
                Nenhuma loja encontrada.{' '}
                <button type="button" className="loja-pick-link" onClick={() => setNovaLojaOpen(true)}>
                  Cadastrar nova loja
                </button>
              </li>
            ) : (
              filtered.map((l) => (
                <li key={l.codigo}>
                  <button
                    type="button"
                    className={`loja-pick-item ${String(pickedCodigo) === String(l.codigo) ? 'loja-pick-item--active' : ''}`}
                    onClick={() => pickLoja(l)}
                  >
                    <strong>{l.codigo}</strong>
                    <span>{l.fantasia || l.razaoSocial || '—'}</span>
                    {l.idEmpenho ? <small>Empenho atual: {l.idEmpenho}</small> : null}
                  </button>
                </li>
              ))
            )}
          </ul>

          {pickedMeta ? (
            <label>
              Nome exibido no vínculo (opcional)
              <input className="duo-input" value={razaoNome} onChange={(e) => setRazaoNome(e.target.value)} />
            </label>
          ) : null}
      </div>

      <NovaLojaModal
        open={novaLojaOpen}
        onClose={() => setNovaLojaOpen(false)}
        saving={saving}
        wrapSave={wrapSave}
        onSaved={async (codigo, items) => {
          onLojasRefresh(items);
          const loja = items.find((l) => String(l.codigo) === String(codigo));
          if (loja) pickLoja(loja);
          await adminRefApi.bulkSaveClientesEmpenho([
            {
              idEmpenho,
              clienteCodigo: codigo,
              razaoNome: loja?.fantasia || loja?.razaoSocial || ''
            }
          ]);
          setNovaLojaOpen(false);
          resetAndClose();
          onLinked?.();
        }}
      />
    </DuoModal>
  );
}
