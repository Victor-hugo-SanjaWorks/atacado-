/**
 * CRUD de lojas (comprador): dados na planilha; senha em modal dedicado (nunca na célula).
 */
import { ClipboardCopy, KeyRound, Users } from 'lucide-react';
import * as adminApi from '../../api/adminApi.js';
import { copyTextToClipboard } from '../../utils/lojaCredentials.js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  buildLojasBaseline,
  formatLojaCellValue,
  getLojaCellValidation,
  isLojaRowDirty,
  lojaRowId,
  validateLojasSheet
} from '../../utils/lojaRowValidation.js';
import * as adminRefApi from '../../api/adminRefApi.js';
import { ADMIN_LOJAS_HELP } from '../../content/adminHelpContent.js';
import { formatCnpjDisplay, validateCnpjInput } from '../../utils/cnpjFmt.js';
import { formatPhoneDisplay, normalizePhoneDigits } from '../../utils/phoneFmt.js';
import { formatApiError } from '../../utils/apiError.js';
import { AdminTabGuide } from './AdminTabGuide.jsx';
import { LojaAcessoModal } from './LojaAcessoModal.jsx';
import { LojasDuplicadosModal } from './LojasDuplicadosModal.jsx';
import { NovaLojaModal } from './NovaLojaModal.jsx';
import { SpreadsheetTable } from './SpreadsheetTable.jsx';

const SUBS = [
  { id: 'lojas', label: 'Lojas' },
  { id: 'entrega', label: 'Dias de entrega' }
];

const LOJA_COLS = [
  { key: 'codigo', label: 'Código', width: 72, sticky: true, stickyLeft: 36 },
  {
    key: 'funcionarios',
    label: 'Funcionários',
    width: 172,
    readOnly: true,
    clickable: true,
    actionCta: true,
    sticky: true,
    stickyLeft: 108
  },
  { key: 'fantasia', label: 'Fantasia', width: 140 },
  { key: 'razaoSocial', label: 'Razão social', width: 160 },
  { key: 'cnpj', label: 'CNPJ', width: 130 },
  { key: 'telefone', label: 'Telefone', width: 120 },
  {
    key: 'acessoComprador',
    label: 'Acesso',
    width: 100,
    readOnly: true,
    clickable: true
  },
  { key: 'idEmpenho', label: 'Empenho', width: 80, readOnly: true },
  { key: 'email', label: 'E-mail', width: 140 }
];

const DIAS_COLS = [
  { key: 'clienteCodigo', label: 'Cód.', width: 64, readOnly: true },
  { key: 'razaoSocial', label: 'Razão social', width: 200, readOnly: true },
  { key: 'fantasia', label: 'Fantasia', width: 140, readOnly: true },
  { key: 'segunda', label: 'Seg', type: 'bool', width: 44 },
  { key: 'terca', label: 'Ter', type: 'bool', width: 44 },
  { key: 'quarta', label: 'Qua', type: 'bool', width: 44 },
  { key: 'quinta', label: 'Qui', type: 'bool', width: 44 },
  { key: 'sexta', label: 'Sex', type: 'bool', width: 44 },
  { key: 'sabado', label: 'Sáb', type: 'bool', width: 44 },
  { key: 'observacao', label: 'Observações', width: 240 }
];

/** @param {boolean} temSenha */
function formatAcessoCompradorCell(temSenha) {
  return temSenha ? 'Pode entrar' : 'Sem senha';
}

/** @param {number} count */
function formatFuncionariosCell(count) {
  const n = Number(count) || 0;
  if (n <= 0) return '0 · Abrir e criar';
  return `${n} · Ver lista`;
}

/**
 * @param {object} row
 */
function mapLojaRow(row) {
  const temSenha = Boolean(row.temSenha);
  const funcionariosCount = Number(row.funcionariosCount) || 0;
  return {
    ...row,
    cnpj: row.cnpj ? formatCnpjDisplay(row.cnpj) : '',
    telefone: row.telefone ? formatPhoneDisplay(row.telefone) : '',
    temSenha,
    temVaultSenha: Boolean(row.temVaultSenha),
    funcionariosCount,
    acessoComprador: formatAcessoCompradorCell(temSenha),
    funcionarios: formatFuncionariosCell(funcionariosCount)
  };
}

/** @param {object} row @param {object[]} lojas */
function openLojaAcessoModal(row, lojas, setPickedCodigo, setSenhaLoja) {
  if (!row?.codigo) return;
  const loja = lojas.find((l) => String(l.codigo) === String(row.codigo)) || mapLojaRow(row);
  setPickedCodigo(String(row.codigo));
  setSenhaLoja(loja);
}

/** @param {object} row */
function mapDiasRow(row) {
  return {
    ...row,
    razaoSocial: String(row.razaoSocial || '').trim(),
    fantasia: String(row.fantasia || '').trim()
  };
}

/**
 * @param {object} props
 * @param {boolean} props.saving
 * @param {(fn: () => Promise<void>) => void} props.wrapSave
 */
export function LojasPanel({ saving, wrapSave }) {
  const [sub, setSub] = useState('lojas');
  const [loading, setLoading] = useState(false);
  const [lojas, setLojas] = useState([]);
  const [dias, setDias] = useState([]);
  const [novaLojaOpen, setNovaLojaOpen] = useState(false);
  const [senhaLoja, setSenhaLoja] = useState(/** @type {object|null} */ (null));
  const [pickedCodigo, setPickedCodigo] = useState('');
  const [copyMsg, setCopyMsg] = useState('');
  const [copyErr, setCopyErr] = useState('');
  const [copyBusy, setCopyBusy] = useState(false);
  const [lojasBaseline, setLojasBaseline] = useState(() => new Map());
  const [duplicadosOpen, setDuplicadosOpen] = useState(false);

  const sheetValidation = useMemo(
    () => validateLojasSheet(lojas, lojasBaseline),
    [lojas, lojasBaseline]
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (sub === 'lojas') {
        const { items } = await adminRefApi.fetchRefClientes();
        const mapped = (items || []).map(mapLojaRow);
        setLojas(mapped);
        setLojasBaseline(buildLojasBaseline(mapped));
      } else {
        const { items } = await adminRefApi.fetchDeliveryDays();
        setDias((items || []).map(mapDiasRow));
      }
    } finally {
      setLoading(false);
    }
  }, [sub]);

  useEffect(() => {
    load();
  }, [load]);

  const lojaParaSenha = useMemo(() => {
    if (!pickedCodigo) return null;
    return lojas.find((l) => String(l.codigo) === String(pickedCodigo)) || null;
  }, [lojas, pickedCodigo]);

  const copiarCredenciaisLoja = async () => {
    if (!lojaParaSenha?.codigo) return;
    setCopyErr('');
    setCopyMsg('');
    setCopyBusy(true);
    try {
      const res = await adminApi.copyLojaCredentials(String(lojaParaSenha.codigo), {});
      await copyTextToClipboard(res.text);
      setCopyMsg('Credenciais copiadas!');
    } catch (e) {
      setCopyErr(formatApiError(e, 'Não foi possível copiar.'));
    } finally {
      setCopyBusy(false);
    }
  };

  const updateLojaField = useCallback((rowId, fieldKey, value) => {
    setLojas((prev) =>
      prev.map((r) => (lojaRowId(r) === rowId ? { ...r, [fieldKey]: value } : r))
    );
  }, []);

  useEffect(() => {
    if (duplicadosOpen && !sheetValidation.hasDuplicates) setDuplicadosOpen(false);
  }, [duplicadosOpen, sheetValidation.hasDuplicates]);

  const saveLojas = () => {
    if (!sheetValidation.canSave) {
      if (sheetValidation.hasDuplicates) setDuplicadosOpen(true);
      return;
    }
    if (!sheetValidation.hasDirty) return;
    return wrapSave(async () => {
      const items = lojas.filter((r) => isLojaRowDirty(r, lojasBaseline)).map((r) => {
        const v = validateCnpjInput(r.cnpj);
        const cnpj = v.ok ? v.digits : '';
        const telefone = normalizePhoneDigits(r.telefone);
        return {
          codigo: String(r.codigo || '').trim(),
          fantasia: r.fantasia || '',
          razaoSocial: r.razaoSocial || '',
          email: r.email || '',
          identificacao: r.identificacao || '',
          pedidoMinimo: r.pedidoMinimo || '',
          cnpj,
          telefone
        };
      });
      if (!items.length) return;
      const { items: next } = await adminRefApi.bulkSaveClientes(items);
      const mapped = (next || []).map(mapLojaRow);
      setLojas(mapped);
      setLojasBaseline(buildLojasBaseline(mapped));
    });
  };

  const saveDias = () =>
    wrapSave(async () => {
      const items = dias.map((r) => ({
        clienteCodigo: String(r.clienteCodigo || '').trim(),
        segunda: Boolean(r.segunda),
        terca: Boolean(r.terca),
        quarta: Boolean(r.quarta),
        quinta: Boolean(r.quinta),
        sexta: Boolean(r.sexta),
        sabado: Boolean(r.sabado),
        observacao: r.observacao || ''
      }));
      const { items: next } = await adminRefApi.bulkSaveDeliveryDays(items);
      setDias((next || []).map(mapDiasRow));
    });

  return (
    <div className="lojas-panel">
      <AdminTabGuide
        title="Lojas"
        subtitle="Cadastre código, CNPJ (único por loja), e-mail e telefone na planilha. Coluna Funcionários abre o painel para listar e criar atendentes — mesmo com 0."
        quickSteps={ADMIN_LOJAS_HELP.steps}
        helpContent={ADMIN_LOJAS_HELP}
      />

      <nav className="lojas-subnav" aria-label="Cadastro de lojas">
        {SUBS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`duo-btn duo-btn--pill ${sub === s.id ? 'duo-btn--pill-active' : ''}`}
            onClick={() => setSub(s.id)}
          >
            {s.label}
          </button>
        ))}
      </nav>

      {loading ? <p className="form-hint">Carregando…</p> : null}

      {sub === 'lojas' && !loading ? (
        <div className="duo-card">
          <div className="lojas-func-banner" role="note">
            <Users size={20} aria-hidden />
            <div className="lojas-func-banner-text">
              <strong>Funcionários da loja</strong>
              <span>
                Toque no botão roxo <em>Abrir e criar</em> na coluna ao lado do código — ou marque uma loja e use o
                botão verde abaixo.
              </span>
            </div>
          </div>
          <SpreadsheetTable
            columns={LOJA_COLS}
            rows={lojas}
            onRowsChange={setLojas}
            rowKey={(row) => row.codigo || row._localId}
            onAddClick={() => setNovaLojaOpen(true)}
            addButtonLabel="Nova loja"
            onSelectionChange={(rows) => {
              const one = rows.length === 1 && rows[0].codigo ? String(rows[0].codigo) : '';
              setPickedCodigo(one);
            }}
            onRowCellClick={(row, colKey) => {
              if ((colKey !== 'acessoComprador' && colKey !== 'funcionarios') || !row.codigo) return;
              openLojaAcessoModal(row, lojas, setPickedCodigo, setSenhaLoja);
            }}
            newRow={() => ({
              codigo: '',
              fantasia: '',
              razaoSocial: '',
              cnpj: '',
              telefone: '',
              acessoComprador: 'Sem senha',
              funcionarios: '0 · Abrir e criar',
              email: '',
              idEmpenho: ''
            })}
            pasteKeys={['codigo', 'fantasia', 'razaoSocial', 'cnpj', 'telefone', 'email']}
            onSave={saveLojas}
            saving={saving}
            saveDisabled={!sheetValidation.canSave || !sheetValidation.hasDirty}
            transformCellValue={formatLojaCellValue}
            getCellState={(row, col) => getLojaCellValidation(row, col.key, sheetValidation.cells)}
            validationBanner={
              sheetValidation.hasErrors || sheetValidation.hasDirty ? (
                <div
                  className={`sheet-validation-bar ${
                    sheetValidation.hasErrors ? 'sheet-validation-bar--error' : 'sheet-validation-bar--dirty'
                  }`}
                  role="status"
                >
                  {sheetValidation.hasErrors ? (
                    <div className="sheet-validation-error-row">
                      <p className="sheet-validation-msg">
                        <strong>{sheetValidation.errors.length} problema(s) — corrija antes de salvar:</strong>{' '}
                        {sheetValidation.errors.slice(0, 2).join(' · ')}
                        {sheetValidation.errors.length > 2
                          ? ` · …e mais ${sheetValidation.errors.length - 2}.`
                          : ''}
                      </p>
                      {sheetValidation.hasDuplicates ? (
                        <button
                          type="button"
                          className="duo-btn duo-btn--primary sheet-dup-resolve-btn"
                          onClick={() => setDuplicadosOpen(true)}
                        >
                          Resolver duplicados ({sheetValidation.duplicateGroups.length})
                        </button>
                      ) : null}
                    </div>
                  ) : (
                    <p className="sheet-validation-msg">
                      <strong>Alterações pendentes</strong> — células em amarelo. Clique em{' '}
                      <strong>Salvar alterações</strong> para aplicar.
                    </p>
                  )}
                </div>
              ) : null
            }
            hint="CNPJ e e-mail são validados ao digitar (vermelho = erro). Amarelo = alterado, ainda não salvo."
            toolbarExtra={
              <button
                type="button"
                className="duo-btn duo-btn--primary sheet-func-toolbar-btn"
                disabled={!lojaParaSenha || saving}
                title={
                  lojaParaSenha
                    ? 'Abrir painel de funcionários da loja marcada'
                    : 'Marque uma loja na tabela ou toque Funcionários em uma linha'
                }
                onClick={() =>
                  lojaParaSenha && openLojaAcessoModal(lojaParaSenha, lojas, setPickedCodigo, setSenhaLoja)
                }
              >
                <Users size={16} aria-hidden />
                Funcionários
              </button>
            }
            onDeleteSelected={async (picked) => {
              const codigos = picked.map((r) => String(r.codigo)).filter(Boolean);
              const { items } = await adminRefApi.bulkDeleteClientes(codigos);
              setLojas((items || []).map(mapLojaRow));
              setPickedCodigo('');
            }}
          />

          <div className="loja-senha-bar">
            {lojaParaSenha ? (
              <>
                <p className="loja-senha-bar-text">
                  <strong>{lojaParaSenha.codigo}</strong>
                  {lojaParaSenha.fantasia ? ` — ${lojaParaSenha.fantasia}` : ''}
                  <span
                    className={`loja-senha-pill ${lojaParaSenha.temSenha ? 'loja-senha-pill--ok' : 'loja-senha-pill--off'}`}
                  >
                    {lojaParaSenha.temSenha ? 'Pode entrar' : 'Sem senha'}
                  </span>
                  <span
                    className={`loja-senha-pill loja-senha-pill--func ${
                      lojaParaSenha.funcionariosCount > 0 ? '' : 'loja-senha-pill--func-empty'
                    }`}
                  >
                    {lojaParaSenha.funcionariosCount === 1
                      ? '1 funcionário'
                      : `${lojaParaSenha.funcionariosCount || 0} funcionários`}
                  </span>
                </p>
                <button
                  type="button"
                  className="duo-btn duo-btn--primary"
                  onClick={() => openLojaAcessoModal(lojaParaSenha, lojas, setPickedCodigo, setSenhaLoja)}
                >
                  <Users size={16} />
                  {lojaParaSenha.funcionariosCount > 0 ? 'Ver funcionários' : 'Criar funcionário'}
                </button>
                {lojaParaSenha.temVaultSenha ? (
                  <button
                    type="button"
                    className="duo-btn duo-btn--ghost loja-senha-copy-btn"
                    disabled={copyBusy}
                    onClick={copiarCredenciaisLoja}
                    title="Copia link, login e senha guardada no sistema"
                  >
                    <ClipboardCopy size={16} />
                    {copyBusy ? 'Copiando…' : 'Copiar gerente'}
                  </button>
                ) : null}
              </>
            ) : (
              <p className="form-hint loja-senha-bar-hint">
                Toque <strong>Funcionários</strong> em qualquer linha ou marque uma loja para abrir o painel (lista + criar atendentes + senha do gerente).
              </p>
            )}
          </div>
          {copyMsg ? <p className="form-hint loja-senha-ok">{copyMsg}</p> : null}
          {copyErr ? <p className="form-error">{copyErr}</p> : null}

          <NovaLojaModal
            open={novaLojaOpen}
            onClose={() => setNovaLojaOpen(false)}
            saving={saving}
            wrapSave={wrapSave}
            onSaved={(_codigo, items) => setLojas((items || []).map(mapLojaRow))}
          />

          <LojasDuplicadosModal
            open={duplicadosOpen}
            onClose={() => setDuplicadosOpen(false)}
            groups={sheetValidation.duplicateGroups}
            onUpdateField={updateLojaField}
          />

          <LojaAcessoModal
            open={Boolean(senhaLoja)}
            onClose={() => setSenhaLoja(null)}
            loja={senhaLoja}
            onSaved={(items) => {
              const mapped = (items || []).map(mapLojaRow);
              setLojas(mapped);
              setLojasBaseline(buildLojasBaseline(mapped));
            }}
          />
        </div>
      ) : null}

      {sub === 'entrega' && !loading ? (
        <div className="duo-card">
          <p className="form-hint lojas-dias-hint">
            Todas as lojas do cadastro aparecem com <strong>código, razão social e fantasia</strong> (somente leitura).
            Marque os dias de entrega e salve — muitas lojas só têm razão social preenchida, não fantasia.
          </p>
          <SpreadsheetTable
            columns={DIAS_COLS}
            rows={dias}
            onRowsChange={setDias}
            rowKey={(row) => row.clienteCodigo || row._localId}
            pasteKeys={['segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado', 'observacao']}
            onSave={saveDias}
            saving={saving}
            hint="Código e fantasia vêm do cadastro de lojas. Cole do Excel apenas colunas de dias (Seg–Sáb) e observação, na mesma ordem das linhas visíveis."
            onDeleteSelected={async (picked) => {
              const cods = picked.map((r) => String(r.clienteCodigo)).filter(Boolean);
              const { items } = await adminRefApi.bulkDeleteDeliveryDays(cods);
              setDias((items || []).map(mapDiasRow));
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
