/**
 * Textos claros sobre o que usar no campo Login (gerente vs atendente).
 */

/**
 * @param {string} digits
 */
function formatPhoneBr(digits) {
  const d = String(digits || '').replace(/\D/g, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return d || '';
}

/**
 * @param {{ codigo?: string, cnpj?: string, email?: string, telefone?: string }} opts
 */
export function listGerenteLoginOptions(opts = {}) {
  /** @type {{ key: string, label: string }[]} */
  const out = [];
  const cnpj = String(opts.cnpj || '').trim();
  if (cnpj) out.push({ key: 'cnpj', label: `CNPJ (${cnpj})` });
  return out;
}

/**
 * @param {{ codigo?: string, cnpj?: string, email?: string, telefone?: string }} opts
 */
export function buildGerenteLoginHint(opts = {}) {
  const list = listGerenteLoginOptions(opts);
  if (!list.length) {
    return 'Gerente: cadastre o CNPJ da loja na aba Lojas para poder entrar.';
  }
  return `Gerente — no campo Login use somente o ${list[0].label}.`;
}

/**
 * @param {{ email?: string, telefone?: string }} opts
 */
export function listAtendenteLoginOptions(opts = {}) {
  /** @type {{ key: string, label: string }[]} */
  const out = [];
  const email = String(opts.email || '').trim();
  const telefone = String(opts.telefone || '').replace(/\D/g, '');
  if (email) out.push({ key: 'email', label: `e-mail (${email})` });
  if (telefone.length >= 10) out.push({ key: 'phone', label: `telefone (${formatPhoneBr(telefone)})` });
  return out;
}

/**
 * @param {{ email?: string, telefone?: string }} opts
 */
export function buildAtendenteLoginHint(opts = {}) {
  const list = listAtendenteLoginOptions(opts);
  if (!list.length) return 'Atendente: cadastre e-mail ou telefone pessoal para login.';
  const labels = list.map((o) => o.label);
  if (labels.length === 1) {
    return `Atendente — no campo Login use só ${labels[0]}. Não use CNPJ nem código da loja.`;
  }
  return `Atendente — no campo Login use só ${labels[0]} ou ${labels[1]}. Não use CNPJ nem código da loja.`;
}

/**
 * Bloco "COMO ENTRAR" para texto copiado.
 * @param {'store_admin'|'store_attendant'|'gerente'} role
 * @param {object} opts
 */
export function buildComoEntrarBlock(role, opts = {}) {
  const hint =
    role === 'store_admin' || role === 'gerente'
      ? buildGerenteLoginHint(opts)
      : buildAtendenteLoginHint(opts);
  return `COMO ENTRAR\n${hint}`;
}
