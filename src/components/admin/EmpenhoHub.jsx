/**
 * Centro do admin: selecione o empenho → lojas + catálogo de produtos desse contrato.
 */
import { Copy, Eye, Plus, Power, Store } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import * as adminRefApi from '../../api/adminRefApi.js';
import { ADMIN_TOOLTIPS } from '../../content/adminTooltips.js';
import { ADMIN_EMPENHO_HELP } from '../../content/adminHelpContent.js';
import { HelpTip } from '../HelpTip.jsx';
import { AdminTabGuide } from './AdminTabGuide.jsx';
import { DuoModal } from './DuoModal.jsx';
import { LojaVincularModal } from './LojaVincularModal.jsx';
import { SpreadsheetTable } from './SpreadsheetTable.jsx';
import { normalizeProdutoEmpenhoRow, produtoEmpenhoToSave } from '../../utils/produtoEmpenho.js';

const money = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** @param {string} idEmpenho */
function linkColumns(_idEmpenho) {
  return [
    { key: 'idEmpenho', label: 'Empenho', width: 72, readOnly: true },
    { key: 'clienteCodigo', label: 'Cód. loja', width: 80 },
    { key: 'razaoNome', label: 'Nome da loja', width: 200 }
  ];
}

/** @param {string} idEmpenho */
function productColumns(_idEmpenho) {
  return [
    { key: 'idEmpenho', label: 'Empenho', width: 72, readOnly: true },
    { key: 'codigoProduto', label: 'Cód. produto', width: 88 },
    { key: 'descricao', label: 'Descrição', width: 200 },
    { key: 'nomeProduto', label: 'Produto', width: 120 },
    { key: 'corte', label: 'Corte', width: 100 },
    { key: 'espessura', label: 'Espessura', width: 88 },
    { key: 'valorKg', label: 'R$/kg', type: 'number', width: 80 },
    { key: 'valorPacote', label: 'R$/pacote', type: 'number', width: 88 },
    { key: 'unidadePacote', label: 'Un.', width: 56 },
    { key: 'pesoPacoteKg', label: 'Peso pacote (kg)', type: 'number', width: 110 },
    { key: 'compradorVe', label: 'Comprador vê', width: 120, readOnly: true }
  ];
}

/** @param {object} row */
function compradorVeLabel(row) {
  const kg = row.valorKg !== '' && row.valorKg != null && Number(row.valorKg) > 0;
  const pk = row.valorPacote !== '' && row.valorPacote != null && Number(row.valorPacote) > 0;
  if (kg && pk) return `Kg + ${row.unidadePacote || 'pacote'}`;
  if (kg) return 'Só kg';
  if (pk) return `Só ${row.unidadePacote || 'pacote'}`;
  return '— sem preço';
}

const EMPTY_PROD = {
  codigoProduto: '',
  descricao: '',
  nomeProduto: '',
  corte: '',
  espessura: '',
  valorKg: '',
  valorPacote: '',
  unidadePacote: 'CX',
  pesoPacoteKg: ''
};

/**
 * @param {object} props
 * @param {boolean} props.saving
 * @param {(fn: () => Promise<void>) => void} props.wrapSave
 */
export function EmpenhoHub({ saving, wrapSave }) {
  const [empenhos, setEmpenhos] = useState([]);
  const [selected, setSelected] = useState('');
  const [clientLinks, setClientLinks] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [lojasCadastro, setLojasCadastro] = useState([]);
  const [loading, setLoading] = useState(false);
  const [copyFrom, setCopyFrom] = useState('');
  const [copyTo, setCopyTo] = useState('');
  const [showPreview, setShowPreview] = useState(true);

  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [prodForm, setProdForm] = useState({ ...EMPTY_PROD });
  const [prodModalErr, setProdModalErr] = useState('');
  const [lojaModalOpen, setLojaModalOpen] = useState(false);
  const [newEmpModal, setNewEmpModal] = useState(false);
  const [newEmpId, setNewEmpId] = useState('');
  const [newEmpNome, setNewEmpNome] = useState('');

  const loadIndex = useCallback(async () => {
    const { items } = await adminRefApi.fetchEmpenhosIndex();
    setEmpenhos(items || []);
    setSelected((prev) => {
      if (prev && items?.some((e) => String(e.idEmpenho) === String(prev))) return prev;
      const firstActive = items?.find((e) => e.ativo !== false);
      return firstActive ? String(firstActive.idEmpenho) : '';
    });
  }, []);

  const loadEmpenho = useCallback(async (idEmpenho) => {
    if (!idEmpenho) {
      setClientLinks([]);
      setProdutos([]);
      return;
    }
    setLoading(true);
    try {
      const [linksRes, prodRes] = await Promise.all([
        adminRefApi.fetchClientesEmpenho(),
        adminRefApi.fetchProdutosEmpenho(idEmpenho)
      ]);
      setClientLinks(
        (linksRes.items || [])
          .filter((r) => String(r.idEmpenho) === String(idEmpenho))
          .map((r) => ({ ...r, idEmpenho: String(idEmpenho) }))
      );
      setProdutos(
        (prodRes.items || []).map((p) => ({
          ...normalizeProdutoEmpenhoRow(p, idEmpenho),
          compradorVe: compradorVeLabel(p)
        }))
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadIndex();
    adminRefApi.fetchRefClientes().then(({ items }) => setLojasCadastro(items || []));
  }, [loadIndex]);

  useEffect(() => {
    loadEmpenho(selected);
    setCopyFrom(selected || '');
  }, [selected, loadEmpenho]);

  const produtosDisplay = useMemo(
    () =>
      produtos.map((p) => ({
        ...p,
        idEmpenho: selected,
        compradorVe: compradorVeLabel(p)
      })),
    [produtos, selected]
  );

  const clientLinksDisplay = useMemo(
    () => clientLinks.map((r) => ({ ...r, idEmpenho: selected })),
    [clientLinks, selected]
  );

  const meta = empenhos.find((e) => String(e.idEmpenho) === String(selected));
  const empLabel = selected || '—';

  const saveClients = () =>
    wrapSave(async () => {
      const items = clientLinks.map((r) => ({
        idEmpenho: selected,
        clienteCodigo: String(r.clienteCodigo || '').trim(),
        razaoNome: r.razaoNome || ''
      }));
      const { items: next } = await adminRefApi.bulkSaveClientesEmpenho(items);
      setClientLinks(
        (next || [])
          .filter((r) => String(r.idEmpenho) === String(selected))
          .map((r) => ({ ...r, idEmpenho: String(selected) }))
      );
      await loadIndex();
    });

  const saveProducts = () =>
    wrapSave(async () => {
      const items = produtos.map((r) => produtoEmpenhoToSave(r, selected));
      const { items: next } = await adminRefApi.bulkSaveProdutosEmpenho(items);
      setProdutos(
        (next || [])
          .filter((p) => String(p.idEmpenho) === String(selected))
          .map((p) => ({
            ...normalizeProdutoEmpenhoRow(p, selected),
            compradorVe: compradorVeLabel(p)
          }))
      );
      await loadIndex();
    });

  const validateProdForm = () => {
    const codigo = String(prodForm.codigoProduto || '').trim();
    if (!codigo) return 'Informe o código do produto.';
    if (!String(prodForm.descricao || '').trim()) return 'Informe a descrição do produto.';
    const kg = prodForm.valorKg !== '' && prodForm.valorKg != null ? Number(prodForm.valorKg) : NaN;
    const pk = prodForm.valorPacote !== '' && prodForm.valorPacote != null ? Number(prodForm.valorPacote) : NaN;
    const hasKg = Number.isFinite(kg) && kg > 0;
    const hasPack = Number.isFinite(pk) && pk > 0;
    if (!hasKg && !hasPack) return 'Informe pelo menos um preço: R$/kg ou R$/pacote.';
    return '';
  };

  const addProductFromModal = () =>
    wrapSave(async () => {
      setProdModalErr('');
      const validation = validateProdForm();
      if (validation) {
        setProdModalErr(validation);
        throw new Error(validation);
      }
      const codigo = String(prodForm.codigoProduto || '').trim();
      const row = {
        idEmpenho: selected,
        codigoProduto: codigo,
        descricao: prodForm.descricao || '',
        nomeProduto: prodForm.nomeProduto || '',
        valorKg: prodForm.valorKg,
        valorPacote: prodForm.valorPacote,
        unidadePacote: prodForm.unidadePacote || 'CX',
        pesoPacoteKg: prodForm.pesoPacoteKg,
        corte: prodForm.corte || '',
        espessura: prodForm.espessura || ''
      };
      await adminRefApi.bulkSaveProdutosEmpenho([row]);
      setProdModalOpen(false);
      setProdForm({ ...EMPTY_PROD });
      setProdModalErr('');
      await loadEmpenho(selected);
      await loadIndex();
    });

  const onCopyCatalog = async () => {
    if (!copyFrom || !copyTo) {
      window.alert('Selecione empenho de origem e destino.');
      return;
    }
    if (copyFrom === copyTo) {
      window.alert('Origem e destino devem ser diferentes.');
      return;
    }
    if (!window.confirm(`Copiar todo o catálogo do empenho ${copyFrom} para o empenho ${copyTo}?`)) return;
    const res = await adminRefApi.copyProdutosEmpenho(copyFrom, copyTo);
    window.alert(`${res.copied} produto(s) copiado(s).`);
    setSelected(copyTo);
  };

  const onCreateEmpenho = async () => {
    const id = newEmpId.trim();
    if (!id) {
      window.alert('Informe o código do novo empenho.');
      return;
    }
    await adminRefApi.createEmpenho(id, newEmpNome);
    setNewEmpModal(false);
    setNewEmpId('');
    setNewEmpNome('');
    await loadIndex();
    setSelected(id);
  };

  const onToggleEmpenhoAtivo = async () => {
    if (!selected || !meta) return;
    const msg = meta.ativo
      ? `Desativar o empenho ${selected}? Lojas vinculadas deixam de usar este contrato.`
      : `Reativar o empenho ${selected}?`;
    if (!window.confirm(msg)) return;
    await adminRefApi.setEmpenhoAtivo(selected, !meta.ativo);
    await loadIndex();
  };

  const empenhoOptions = (current) =>
    empenhos.map((e) => (
      <option key={e.idEmpenho} value={e.idEmpenho} disabled={!e.ativo && String(e.idEmpenho) !== String(current)}>
        {e.idEmpenho}
        {e.ativo ? '' : ' (inativo)'} · {e.clientes} lojas · {e.produtos} produtos
      </option>
    ));

  return (
    <div className="empenho-hub">
      <AdminTabGuide
        title="Empenhos"
        subtitle="1) Escolha o empenho no bloco verde. 2) Vincule lojas. 3) Cadastre produtos e preços — só aparecem para quem está no empenho."
        quickSteps={ADMIN_EMPENHO_HELP.steps}
        helpContent={ADMIN_EMPENHO_HELP}
      />

      <div className="empenho-hub-hero duo-card">
        <div className="empenho-hub-hero-top">
          <span className="empenho-hub-hero-kicker">Passo 1 — escolha o contrato</span>
          {meta && !meta.ativo ? <span className="empenho-hub-badge empenho-hub-badge--off">Inativo</span> : null}
          {meta?.ativo !== false && selected ? (
            <span className="empenho-hub-badge empenho-hub-badge--on">Ativo</span>
          ) : null}
        </div>

        <label className="empenho-hub-hero-select-wrap">
          <span className="empenho-hub-hero-label">
            Empenho em edição
            <HelpTip text={ADMIN_TOOLTIPS.empenhoPicker} />
          </span>
          <select
            className="empenho-hub-hero-select duo-input"
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">— selecione o empenho —</option>
            {empenhoOptions(selected)}
          </select>
        </label>

        {selected && meta ? (
          <p className="empenho-hub-hero-stats">
            Tudo abaixo é do empenho <strong className="empenho-code">{meta.idEmpenho}</strong> — {meta.clientes}{' '}
            loja(s), {meta.produtos} produto(s) no catálogo.
          </p>
        ) : (
          <p className="empenho-hub-hero-stats empenho-hub-hero-stats--muted">
            Selecione um empenho para ver lojas e produtos desse contrato.
          </p>
        )}

        <div className="empenho-hub-hero-actions">
          <button type="button" className="duo-btn duo-btn--ghost" onClick={() => setNewEmpModal(true)}>
            <Plus size={16} /> Novo empenho
          </button>
          {selected ? (
            <button type="button" className="duo-btn duo-btn--ghost" disabled={saving} onClick={onToggleEmpenhoAtivo}>
              <Power size={16} />
              {meta?.ativo !== false ? `Desativar ${selected}` : `Reativar ${selected}`}
            </button>
          ) : null}
        </div>

        <details className="empenho-hub-copy-details">
          <summary>
            <Copy size={14} aria-hidden />
            Copiar catálogo entre empenhos
            <HelpTip text={ADMIN_TOOLTIPS.copiarCatalogo} />
          </summary>
          <div className="empenho-hub-copy">
            <label>
              De (origem)
              <select className="duo-input" value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)}>
                <option value="">— origem —</option>
                {empenhoOptions(copyFrom)}
              </select>
            </label>
            <span className="empenho-hub-copy-arrow" aria-hidden>
              →
            </span>
            <label>
              Para (destino)
              <select className="duo-input" value={copyTo} onChange={(e) => setCopyTo(e.target.value)}>
                <option value="">— destino —</option>
                {empenhoOptions(copyTo)}
              </select>
            </label>
            <button
              type="button"
              className="duo-btn duo-btn--ghost empenho-hub-copy-btn"
              disabled={saving || !copyFrom || !copyTo}
              onClick={onCopyCatalog}
            >
              Copiar
            </button>
          </div>
        </details>
      </div>

      {loading ? <p className="form-hint">Carregando empenho {empLabel}…</p> : null}

      {selected ? (
        <>
          <section className="duo-card empenho-hub-section">
            <header className="empenho-hub-section-head">
              <Store size={20} aria-hidden />
              <div>
                <h3>
                  Lojas do empenho <span className="empenho-code">{empLabel}</span>
                </h3>
                <p>Compradores destas lojas veem o catálogo do empenho {empLabel}.</p>
              </div>
            </header>
            <SpreadsheetTable
              columns={linkColumns(empLabel)}
              rows={clientLinksDisplay}
              onRowsChange={setClientLinks}
              rowKey={(row) => (row.clienteCodigo ? `${selected}_${row.clienteCodigo}` : row._localId)}
              onAddClick={() => setLojaModalOpen(true)}
              addButtonLabel="Vincular loja"
              newRow={() => ({ idEmpenho: selected, clienteCodigo: '', razaoNome: '' })}
              pasteKeys={['clienteCodigo', 'razaoNome']}
              onSave={saveClients}
              saving={saving}
              hint={`Código da loja deve existir em Lojas. Empenho fixo: ${empLabel}.`}
              onDeleteSelected={async (picked) => {
                const pairs = picked
                  .filter((r) => r.clienteCodigo)
                  .map((r) => ({ idEmpenho: String(selected), clienteCodigo: String(r.clienteCodigo) }));
                const { items } = await adminRefApi.bulkDeleteClientesEmpenho(pairs);
                setClientLinks(
                  (items || [])
                    .filter((r) => String(r.idEmpenho) === String(selected))
                    .map((r) => ({ ...r, idEmpenho: String(selected) }))
                );
              }}
            />
          </section>

          <section className="duo-card empenho-hub-section">
            <header className="empenho-hub-section-head">
              <div>
                <h3>
                  Produtos do empenho <span className="empenho-code">{empLabel}</span>
                </h3>
                <p>
                  Cada linha é um produto com preço neste contrato. O código é do <strong>produto</strong>, não da loja.
                </p>
              </div>
              <button type="button" className="duo-btn duo-btn--ghost" onClick={() => setShowPreview((v) => !v)}>
                <Eye size={16} />
                {showPreview ? 'Ocultar prévia' : 'Prévia do comprador'}
              </button>
            </header>

            {showPreview && produtosDisplay.length > 0 ? (
              <div className="buyer-preview-grid" aria-label={`Prévia catálogo empenho ${empLabel}`}>
                {produtosDisplay.map((p) => {
                  const kg = p.valorKg !== '' && Number(p.valorKg) > 0;
                  const pk = p.valorPacote !== '' && Number(p.valorPacote) > 0;
                  return (
                    <article key={p.codigoProduto} className="buyer-preview-card">
                      <strong>{p.descricao || p.nomeProduto || p.codigoProduto}</strong>
                      <span className="buyer-preview-code">Produto #{p.codigoProduto}</span>
                      <div className="buyer-preview-prices">
                        {kg ? <span>{money(p.valorKg)}/kg</span> : null}
                        {kg && pk ? <span className="buyer-preview-sep">·</span> : null}
                        {pk ? (
                          <span>
                            {money(p.valorPacote)}/{String(p.unidadePacote || 'cx').toLowerCase()}
                          </span>
                        ) : null}
                        {!kg && !pk ? <span className="form-hint">Sem preço</span> : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : null}

            <SpreadsheetTable
              columns={productColumns(empLabel)}
              rows={produtosDisplay}
              onRowsChange={(rows) =>
                setProdutos(
                  rows.map((r) => ({
                    ...normalizeProdutoEmpenhoRow(r, selected),
                    compradorVe: compradorVeLabel(r)
                  }))
                )
              }
              rowKey={(row) => (row.codigoProduto ? `${selected}_${row.codigoProduto}` : row._localId)}
              onAddClick={() => {
                setProdForm({ ...EMPTY_PROD });
                setProdModalOpen(true);
              }}
              addButtonLabel="Adicionar produto"
              newRow={() => ({
                idEmpenho: selected,
                codigoProduto: '',
                descricao: '',
                nomeProduto: '',
                valorKg: '',
                valorPacote: '',
                unidadePacote: 'CX',
                pesoPacoteKg: '',
                corte: '',
                espessura: '',
                compradorVe: '—'
              })}
              pasteKeys={[
                'codigoProduto',
                'descricao',
                'nomeProduto',
                'corte',
                'espessura',
                'valorKg',
                'valorPacote',
                'unidadePacote',
                'pesoPacoteKg'
              ]}
              onSave={saveProducts}
              saving={saving}
              hint={`Produtos e preços salvos no empenho ${empLabel}. Edite na tabela ou use Adicionar produto.`}
              onDeleteSelected={async (picked) => {
                const pairs = picked
                  .filter((r) => r.codigoProduto)
                  .map((r) => ({ idEmpenho: String(selected), codigoProduto: String(r.codigoProduto) }));
                const { items } = await adminRefApi.bulkDeleteProdutosEmpenho(pairs);
                setProdutos(
                  (items || [])
                    .filter((p) => String(p.idEmpenho) === String(selected))
                    .map((p) => ({
                      ...normalizeProdutoEmpenhoRow(p, selected),
                      compradorVe: compradorVeLabel(p)
                    }))
                );
              }}
            />
          </section>
        </>
      ) : (
        <p className="form-hint">Selecione um empenho no bloco verde acima ou crie um novo.</p>
      )}

      <DuoModal
        open={prodModalOpen}
        onClose={() => {
          setProdModalOpen(false);
          setProdModalErr('');
        }}
        title={`Novo produto — empenho ${empLabel}`}
        footer={
          <>
            <button
              type="button"
              className="duo-btn duo-btn--ghost"
              onClick={() => {
                setProdModalOpen(false);
                setProdModalErr('');
              }}
            >
              Cancelar
            </button>
            <button type="button" className="duo-btn duo-btn--primary" disabled={saving} onClick={addProductFromModal}>
              {saving ? 'Salvando…' : 'Salvar produto'}
            </button>
          </>
        }
      >
        <p className="form-hint">
          Este produto ficará no catálogo do empenho <strong className="empenho-code">{empLabel}</strong>.
        </p>
        {prodModalErr ? (
          <p className="form-error" role="alert">
            {prodModalErr}
          </p>
        ) : null}
        <form
          className="duo-modal-form"
          onSubmit={(e) => {
            e.preventDefault();
            addProductFromModal();
          }}
        >
          <label>
            Código do produto
            <input
              className="duo-input"
              value={prodForm.codigoProduto}
              onChange={(e) => setProdForm((f) => ({ ...f, codigoProduto: e.target.value }))}
              placeholder="Ex: 1054"
              required
            />
          </label>
          <label>
            Descrição
            <input
              className="duo-input"
              value={prodForm.descricao}
              onChange={(e) => setProdForm((f) => ({ ...f, descricao: e.target.value }))}
              placeholder="Ex: Alface Americana Higienizado(a) picado"
            />
          </label>
          <label>
            Produto
            <input
              className="duo-input"
              value={prodForm.nomeProduto}
              onChange={(e) => setProdForm((f) => ({ ...f, nomeProduto: e.target.value }))}
              placeholder="Ex: Alface Americana"
            />
          </label>
          <label>
            Corte
            <input
              className="duo-input"
              value={prodForm.corte}
              onChange={(e) => setProdForm((f) => ({ ...f, corte: e.target.value }))}
              placeholder="Ex: picada, Higienizada-o"
            />
          </label>
          <label>
            Espessura
            <input
              className="duo-input"
              value={prodForm.espessura}
              onChange={(e) => setProdForm((f) => ({ ...f, espessura: e.target.value }))}
              placeholder="Ex: fina, 4 mm"
            />
          </label>
          <label>
            Preço R$/kg
            <input
              className="duo-input"
              type="number"
              step="0.01"
              value={prodForm.valorKg}
              onChange={(e) => setProdForm((f) => ({ ...f, valorKg: e.target.value }))}
            />
          </label>
          <label>
            Preço R$/pacote
            <input
              className="duo-input"
              type="number"
              step="0.01"
              value={prodForm.valorPacote}
              onChange={(e) => setProdForm((f) => ({ ...f, valorPacote: e.target.value }))}
            />
          </label>
          <label>
            Unidade do pacote
            <input
              className="duo-input"
              value={prodForm.unidadePacote}
              onChange={(e) => setProdForm((f) => ({ ...f, unidadePacote: e.target.value }))}
              placeholder="CX"
            />
          </label>
          <label>
            Peso do pacote (kg)
            <input
              className="duo-input"
              type="number"
              step="0.001"
              value={prodForm.pesoPacoteKg}
              onChange={(e) => setProdForm((f) => ({ ...f, pesoPacoteKg: e.target.value }))}
            />
          </label>
        </form>
      </DuoModal>

      <LojaVincularModal
        open={lojaModalOpen}
        onClose={() => setLojaModalOpen(false)}
        idEmpenho={selected}
        lojasCadastro={lojasCadastro}
        onLojasRefresh={setLojasCadastro}
        saving={saving}
        wrapSave={wrapSave}
        onLinked={() => {
          loadEmpenho(selected);
          loadIndex();
        }}
      />

      <DuoModal
        open={newEmpModal}
        onClose={() => setNewEmpModal(false)}
        title="Novo empenho"
        footer={
          <>
            <button type="button" className="duo-btn duo-btn--ghost" onClick={() => setNewEmpModal(false)}>
              Cancelar
            </button>
            <button type="button" className="duo-btn duo-btn--primary" disabled={saving} onClick={onCreateEmpenho}>
              Criar empenho
            </button>
          </>
        }
      >
        <div className="duo-modal-form">
          <label>
            Código do empenho
            <input
              className="duo-input"
              value={newEmpId}
              onChange={(e) => setNewEmpId(e.target.value)}
              placeholder="Ex: 2524"
            />
          </label>
          <label>
            Nome interno (opcional)
            <input
              className="duo-input"
              value={newEmpNome}
              onChange={(e) => setNewEmpNome(e.target.value)}
              placeholder="Ex: Contrato região sul"
            />
          </label>
        </div>
      </DuoModal>
    </div>
  );
}
