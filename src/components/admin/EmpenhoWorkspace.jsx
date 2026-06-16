/**
 * Edição focada por empenho: clientes e produtos do mesmo contrato lado a lado.
 */
import { useCallback, useEffect, useState } from 'react';
import * as adminRefApi from '../../api/adminRefApi.js';
import { AdminTabGuide } from './AdminTabGuide.jsx';
import { SpreadsheetTable } from './SpreadsheetTable.jsx';
import { ADMIN_REF_TAB_HELP } from '../../content/adminHelpContent.js';
import { HelpTip } from '../HelpTip.jsx';
import { ADMIN_TOOLTIPS } from '../../content/adminTooltips.js';

const LINK_COLS = [
  { key: 'idEmpenho', label: 'Nº empenho', width: 88, readOnly: true },
  { key: 'clienteCodigo', label: 'Cód. cliente', width: 88 },
  { key: 'razaoNome', label: 'Razão / nome', width: 200 }
];

const PROD_COLS = [
  { key: 'idEmpenho', label: 'Empenho', width: 72, readOnly: true },
  { key: 'codigoProduto', label: 'Cód. prod.', width: 80 },
  { key: 'descricao', label: 'Descrição', width: 200 },
  { key: 'nomeProduto', label: 'Produto', width: 120 },
  { key: 'corte', label: 'Corte', width: 100 },
  { key: 'espessura', label: 'Espessura', width: 88 },
  { key: 'valor', label: 'Valor R$', type: 'number', width: 88 },
  { key: 'unMedida', label: 'Un.', width: 56 },
  { key: 'pesoPacoteKg', label: 'Peso pacote (kg)', type: 'number', width: 110 }
];

/**
 * @param {object} props
 * @param {boolean} props.saving
 * @param {(fn: () => Promise<void>) => void} props.wrapSave
 */
export function EmpenhoWorkspace({ saving, wrapSave }) {
  const [empenhos, setEmpenhos] = useState([]);
  const [selected, setSelected] = useState('');
  const [clientLinks, setClientLinks] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadIndex = useCallback(async () => {
    const { items } = await adminRefApi.fetchEmpenhosIndex();
    setEmpenhos(items || []);
    if (!selected && items?.[0]) setSelected(String(items[0].idEmpenho));
  }, [selected]);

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
      const links = (linksRes.items || []).filter((r) => String(r.idEmpenho) === String(idEmpenho));
      setClientLinks(links);
      setProdutos(
        (prodRes.items || []).map((p) => ({
          ...p,
          valor: p.valor != null ? String(p.valor) : ''
        }))
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadIndex();
  }, [loadIndex]);

  useEffect(() => {
    loadEmpenho(selected);
  }, [selected, loadEmpenho]);

  const saveClients = () =>
    wrapSave(async () => {
      const items = clientLinks.map((r) => ({
        idEmpenho: selected,
        clienteCodigo: String(r.clienteCodigo || '').trim(),
        razaoNome: r.razaoNome || ''
      }));
      const { items: next } = await adminRefApi.bulkSaveClientesEmpenho(items);
      const filtered = (next || []).filter((r) => String(r.idEmpenho) === String(selected));
      setClientLinks(filtered);
      await loadIndex();
    });

  const saveProducts = () =>
    wrapSave(async () => {
      const items = produtos.map((r) => ({
        idEmpenho: selected,
        codigoProduto: String(r.codigoProduto || '').trim(),
        descricao: r.descricao || '',
        nomeProduto: r.nomeProduto || '',
        valor: Number(r.valor),
        unMedida: r.unMedida || 'KG',
        pesoPacoteKg: r.pesoPacoteKg,
        corte: r.corte || '',
        espessura: r.espessura || ''
      }));
      const { items: next } = await adminRefApi.bulkSaveProdutosEmpenho(items);
      setProdutos((next || []).map((p) => ({ ...p, valor: String(p.valor) })));
      await loadIndex();
    });

  const meta = empenhos.find((e) => String(e.idEmpenho) === String(selected));

  return (
    <div className="empenho-workspace">
      <AdminTabGuide
        title="Editar por empenho"
        subtitle="Escolha o número do contrato e edite lojas vinculadas e produtos/preços no mesmo lugar."
        quickSteps={[
          'Selecione o empenho na lista',
          'Edite clientes (esquerda) e produtos (direita)',
          'Salve cada bloco após alterar'
        ]}
        helpContent={{
          ...ADMIN_REF_TAB_HELP.empenho,
          title: 'Painel por empenho',
          summary:
            'Visão unificada do contrato: quais lojas usam este empenho e quais produtos/preços elas enxergam ao logar.'
        }}
      />

      <div className="empenho-picker sheet-filters">
        <label>
          Empenho ativo
          <HelpTip text={ADMIN_TOOLTIPS.empenhoPicker} />
          <select value={selected} onChange={(e) => setSelected(e.target.value)}>
            <option value="">— selecione —</option>
            {empenhos.map((e) => (
              <option key={e.idEmpenho} value={e.idEmpenho}>
                {e.idEmpenho} ({e.clientes} lojas · {e.produtos} produtos)
              </option>
            ))}
          </select>
        </label>
        {meta ? (
          <p className="form-hint">
            Empenho <strong>{meta.idEmpenho}</strong>: {meta.clientes} cliente(s), {meta.produtos} produto(s)
          </p>
        ) : null}
      </div>

      {loading ? <p className="form-hint">Carregando...</p> : null}

      {selected ? (
        <div className="empenho-split">
          <div className="empenho-split-pane">
            <h3 className="empenho-split-title">Clientes deste empenho</h3>
            <SpreadsheetTable
              columns={LINK_COLS}
              rows={clientLinks}
              onRowsChange={setClientLinks}
              rowKey={(row) =>
                row.idEmpenho && row.clienteCodigo ? `${row.idEmpenho}_${row.clienteCodigo}` : row._localId
              }
              newRow={() => ({ idEmpenho: selected, clienteCodigo: '', razaoNome: '' })}
              pasteKeys={['idEmpenho', 'clienteCodigo', 'razaoNome']}
              onSave={saveClients}
              saving={saving}
              hint="Novas linhas: código da loja já cadastrada na aba Clientes."
              onDeleteSelected={async (picked) => {
                const pairs = picked
                  .filter((r) => r.idEmpenho && r.clienteCodigo)
                  .map((r) => ({ idEmpenho: String(r.idEmpenho), clienteCodigo: String(r.clienteCodigo) }));
                const { items } = await adminRefApi.bulkDeleteClientesEmpenho(pairs);
                setClientLinks((items || []).filter((r) => String(r.idEmpenho) === String(selected)));
              }}
            />
          </div>
          <div className="empenho-split-pane">
            <h3 className="empenho-split-title">Produtos e preços</h3>
            <SpreadsheetTable
              columns={PROD_COLS}
              rows={produtos}
              onRowsChange={setProdutos}
              rowKey={(row) =>
                row.idEmpenho && row.codigoProduto ? `${row.idEmpenho}_${row.codigoProduto}` : row._localId
              }
              newRow={() => ({
                idEmpenho: selected,
                codigoProduto: '',
                descricao: '',
                nomeProduto: '',
                valor: '',
                unMedida: 'KG',
                pesoPacoteKg: '',
                corte: '',
                espessura: ''
              })}
              pasteKeys={[
                'idEmpenho',
                'codigoProduto',
                'descricao',
                'nomeProduto',
                'corte',
                'espessura',
                'valor',
                'unMedida',
                'pesoPacoteKg'
              ]}
              onSave={saveProducts}
              saving={saving}
              helpContent={ADMIN_REF_TAB_HELP.produtos}
              onDeleteSelected={async (picked) => {
                const pairs = picked
                  .filter((r) => r.idEmpenho && r.codigoProduto)
                  .map((r) => ({ idEmpenho: String(r.idEmpenho), codigoProduto: String(r.codigoProduto) }));
                const { items } = await adminRefApi.bulkDeleteProdutosEmpenho(pairs);
                setProdutos((items || []).map((p) => ({ ...p, valor: String(p.valor) })));
              }}
            />
          </div>
        </div>
      ) : (
        <p className="form-hint">Selecione um empenho ou cadastre vínculos na aba Empenho.</p>
      )}
    </div>
  );
}
