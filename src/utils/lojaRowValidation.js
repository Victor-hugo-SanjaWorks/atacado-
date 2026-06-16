/**
 * Validação reativa da planilha de lojas (CNPJ, e-mail, telefone, alterações pendentes).
 */
import { formatCnpjDisplay, normalizeCnpjDigits, validateCnpjInput } from './cnpjFmt.js';
import { isValidEmailInput, normalizeEmailInput } from './emailFmt.js';
import { formatPhoneDisplay, normalizePhoneDigits } from './phoneFmt.js';

const EDITABLE_KEYS = ['fantasia', 'razaoSocial', 'cnpj', 'telefone', 'email'];

/** @typedef {'cnpj'|'email'} DuplicateKind */

/**
 * @param {object} row
 */
export function lojaRowId(row) {
  return String(row?.codigo || row?._localId || '').trim();
}

/**
 * @param {object} row
 */
function rowLabel(row) {
  const codigo = String(row?.codigo || '').trim();
  const nome = String(row?.fantasia || row?.razaoSocial || '').trim();
  if (codigo && nome) return `Loja ${codigo} — ${nome}`;
  if (codigo) return `Loja ${codigo}`;
  return nome || 'Loja sem código';
}

/**
 * @param {object} row
 */
function snapshotRow(row) {
  const cnpjVal = validateCnpjInput(row?.cnpj);
  return {
    fantasia: String(row?.fantasia || '').trim(),
    razaoSocial: String(row?.razaoSocial || '').trim(),
    cnpj: cnpjVal.ok && cnpjVal.digits ? cnpjVal.digits : normalizeCnpjDigits(row?.cnpj),
    telefone: normalizePhoneDigits(row?.telefone),
    email: String(row?.email || '').trim().toLowerCase()
  };
}

/**
 * @param {object} row
 * @param {Map<string, object>|null|undefined} baseline
 */
export function isLojaRowDirty(row, baseline) {
  if (row?._localId) return true;
  const codigo = String(row?.codigo || '').trim();
  if (!codigo) return false;
  if (!baseline?.has(codigo)) return true;
  const base = baseline.get(codigo);
  const cur = snapshotRow(row);
  for (const key of EDITABLE_KEYS) {
    if (cur[key] !== base[key]) return true;
  }
  return false;
}

/**
 * @param {object[]} rows
 * @returns {Map<string, object>}
 */
export function buildLojasBaseline(rows) {
  /** @type {Map<string, object>} */
  const map = new Map();
  for (const row of rows || []) {
    const id = lojaRowId(row);
    if (!id || row._localId) continue;
    map.set(id, snapshotRow(row));
  }
  return map;
}

/**
 * @param {object} row
 * @param {string} key
 * @param {unknown} value
 */
export function formatLojaCellValue(row, key, value) {
  if (key === 'cnpj') {
    const digits = String(value || '').replace(/\D/g, '').slice(0, 14);
    return formatCnpjDisplay(digits);
  }
  if (key === 'telefone') return formatPhoneDisplay(value);
  if (key === 'email') return normalizeEmailInput(value);
  return value;
}

/**
 * @param {DuplicateKind} kind
 */
function duplicateFieldKey(kind) {
  if (kind === 'cnpj') return 'cnpj';
  return 'email';
}

/**
 * @param {DuplicateKind} kind
 */
function duplicateKindLabel(kind) {
  if (kind === 'cnpj') return 'CNPJ';
  return 'E-mail';
}

/**
 * @param {DuplicateKind} kind
 * @param {string} raw
 */
function duplicateValueDisplay(kind, raw) {
  if (kind === 'cnpj') return formatCnpjDisplay(raw);
  return raw;
}

/**
 * @param {object[]} rows
 */
export function findLojaDuplicateGroups(rows) {
  /** @type {Map<string, { id: string, codigo: string, label: string, row: object }[]>} */
  const cnpjOwners = new Map();
  /** @type {Map<string, { id: string, codigo: string, label: string, row: object }[]>} */
  const emailOwners = new Map();
  for (const row of rows || []) {
    const id = lojaRowId(row);
    if (!id) continue;
    const codigo = String(row.codigo || '').trim();
    const label = rowLabel(row);
    const entry = { id, codigo, label, row };

    const cnpjVal = validateCnpjInput(row.cnpj);
    if (cnpjVal.ok && cnpjVal.digits) {
      const list = cnpjOwners.get(cnpjVal.digits) || [];
      list.push(entry);
      cnpjOwners.set(cnpjVal.digits, list);
    }

    const em = normalizeEmailInput(row.email);
    if (em && isValidEmailInput(em)) {
      const list = emailOwners.get(em) || [];
      list.push(entry);
      emailOwners.set(em, list);
    }

  }

  /** @type {object[]} */
  const groups = [];

  const pushGroups = (kind, ownersMap) => {
    for (const [raw, owners] of ownersMap) {
      if (owners.length <= 1) continue;
      const fieldKey = duplicateFieldKey(kind);
      groups.push({
        kind,
        fieldKey,
        kindLabel: duplicateKindLabel(kind),
        valueRaw: raw,
        valueDisplay: duplicateValueDisplay(kind, raw),
        hint: `Altere pelo menos um ${duplicateKindLabel(kind).toLowerCase()} abaixo ou deixe em branco em uma das lojas.`,
        rows: owners.map((o) => ({
          id: o.id,
          codigo: o.codigo,
          label: o.label,
          fantasia: o.row.fantasia || '',
          razaoSocial: o.row.razaoSocial || '',
          value: o.row[fieldKey] ?? ''
        }))
      });
    }
  };

  pushGroups('cnpj', cnpjOwners);
  pushGroups('email', emailOwners);

  return groups;
}

/**
 * @param {object[]} rows
 * @param {Map<string, object>|null|undefined} baseline
 */
export function validateLojasSheet(rows, baseline) {
  /** @type {Map<string, { status: 'error'|'dirty', message: string }>} */
  const cells = new Map();
  /** @type {string[]} */
  const errors = [];
  let dirtyCount = 0;

  const duplicateGroups = findLojaDuplicateGroups(rows);

  for (const group of duplicateGroups) {
    const labels = group.rows.map((r) => r.codigo || r.id).join(', ');
    const msg = `${group.kindLabel} ${group.valueDisplay} repetido nas lojas: ${labels}.`;
    for (const r of group.rows) {
      cells.set(`${r.id}::${group.fieldKey}`, { status: 'error', message: msg });
    }
    errors.push(msg);
  }

  for (const row of rows || []) {
    const id = lojaRowId(row);
    if (!id) continue;
    const codigo = String(row.codigo || '').trim();
    const label = codigo || id;

    const cnpjVal = validateCnpjInput(row.cnpj);
    if (!cnpjVal.ok) {
      const msg = cnpjVal.message;
      if (!cells.has(`${id}::cnpj`)) {
        cells.set(`${id}::cnpj`, { status: 'error', message: msg });
        errors.push(`Loja ${label}: ${msg}`);
      }
    }

    const em = String(row.email || '').trim();
    if (em && !isValidEmailInput(em)) {
      const msg = 'E-mail inválido.';
      if (!cells.has(`${id}::email`)) {
        cells.set(`${id}::email`, { status: 'error', message: msg });
        errors.push(`Loja ${label}: ${msg}`);
      }
    }

    const phone = normalizePhoneDigits(row.telefone);
    if (phone && phone.length > 0 && phone.length < 10) {
      const msg = 'Telefone incompleto (use DDD + número).';
      if (!cells.has(`${id}::telefone`)) {
        cells.set(`${id}::telefone`, { status: 'error', message: msg });
        errors.push(`Loja ${label}: ${msg}`);
      }
    }

    if (baseline && codigo && baseline.has(codigo)) {
      const base = baseline.get(codigo);
      const cur = snapshotRow(row);
      for (const key of EDITABLE_KEYS) {
        if (cur[key] !== base[key]) {
          dirtyCount += 1;
          const cellKey = `${id}::${key}`;
          if (!cells.has(cellKey)) {
            cells.set(cellKey, { status: 'dirty', message: 'Alterado — salve para aplicar.' });
          }
        }
      }
    } else if (row._localId) {
      dirtyCount += 1;
      cells.set(`${id}::codigo`, { status: 'dirty', message: 'Loja nova — salve para cadastrar.' });
    }
  }

  const uniqueErrors = [...new Set(errors)];

  return {
    cells,
    errors: uniqueErrors,
    duplicateGroups,
    hasDuplicates: duplicateGroups.length > 0,
    dirtyCount,
    hasErrors: uniqueErrors.length > 0,
    hasDirty: dirtyCount > 0,
    canSave: uniqueErrors.length === 0
  };
}

/**
 * @param {object} row
 * @param {string} colKey
 * @param {Map<string, { status: string, message: string }>} cells
 */
export function getLojaCellValidation(row, colKey, cells) {
  const id = lojaRowId(row);
  if (!id) return null;
  return cells.get(`${id}::${colKey}`) || null;
}
