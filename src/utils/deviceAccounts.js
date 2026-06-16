/**
 * Contas salvas no dispositivo (opt-in) para troca rápida de loja/acesso.
 */
const STORAGE_KEY = 'atacado_device_accounts';

/**
 * @typedef {{
 *   id: string,
 *   login: string,
 *   password: string,
 *   label: string,
 *   fantasia?: string,
 *   cnpj?: string,
 *   refCodigo?: string,
 *   role?: string,
 *   savedAt: number
 * }} DeviceAccount
 */

/**
 * Chave única: login + loja (gerente com mesmo CNPJ em várias unidades).
 * @param {string} login
 * @param {string} [refCodigo]
 */
export function buildAccountId(login, refCodigo = '') {
  const key = String(login || '').trim().toLowerCase();
  const store = String(refCodigo || '').trim();
  if (!key) return '';
  return store ? `${key}::${store}` : key;
}

/**
 * @returns {DeviceAccount[]}
 */
export function listDeviceAccounts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((row) => ({
      ...row,
      refCodigo: row.refCodigo || row.clienteCodigo || ''
    }));
  } catch {
    return [];
  }
}

/**
 * @param {DeviceAccount[]} accounts
 */
function persist(accounts) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
}

/**
 * @param {object} opts
 * @param {string} opts.login
 * @param {string} opts.password
 * @param {string} [opts.label]
 * @param {string} [opts.fantasia]
 * @param {string} [opts.cnpj]
 * @param {string} [opts.refCodigo]
 * @param {string} [opts.role]
 */
export function saveDeviceAccount({ login, password, label, fantasia, cnpj, refCodigo, role }) {
  const id = buildAccountId(login, refCodigo);
  if (!id || !password) return;
  const accounts = listDeviceAccounts().filter((a) => a.id !== id);
  const store = String(refCodigo || '').trim();
  accounts.unshift({
    id,
    login: String(login).trim(),
    password,
    label: label || fantasia || login,
    fantasia: fantasia || '',
    cnpj: cnpj || '',
    refCodigo: store,
    role: role || '',
    savedAt: Date.now()
  });
  persist(accounts.slice(0, 12));
}

/**
 * @param {string} id
 */
export function removeDeviceAccount(id) {
  persist(listDeviceAccounts().filter((a) => a.id !== id));
}
