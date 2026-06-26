/**
 * Dados de referência (planilhas) — consulta comprador e CRUD admin.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPool } from '../db/pool.js';
import { normalizeCnpjDigits, parseCnpjForStore, syntheticCnpjForRefCodigo } from '../utils/cnpj.util.js';
import { isValidEmail, normalizeEmail } from '../utils/email.util.js';
import { classifyBuyerLogin } from '../utils/login-ident.util.js';
import { coercePhoneDigits, normalizePhoneDigits } from '../utils/phone.util.js';
import * as pwd from '../utils/password.util.js';
import {
  encryptPasswordForCopy,
  storePasswordCopyEnc,
  storeUserPasswordCopyEnc
} from '../utils/credential-vault.util.js';
import { catalogCacheByEmpenho, CATALOG_CACHE_MS, invalidateAllBuyerCaches } from './buyer-cache.util.js';
import {
  assertStoreUserLoginUnique,
  getActiveStoreAdminIdByRefCodigo,
  syncStoreAdminLoginPhone,
  mapPgStoreUserLoginError
} from './store-user.service.js';

export { syntheticCnpjForRefCodigo };

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_REF_DIR = path.join(__dirname, '../../../documentos de referencia');

const PHONE_COLUMNS = [
  { key: 'Contatos', tipo: 'contato' },
  { key: 'contatos 2', tipo: 'contato' },
  { key: 'Contatos 3', tipo: 'contato' },
  { key: 'Contatos 4', tipo: 'contato' },
  { key: 'contato 5', tipo: 'contato' },
  { key: 'Contato gerente receber confirmação de pedido', tipo: 'gerente' },
  { key: 'Contato gerente receber confirmação de pedido 2', tipo: 'gerente' },
  { key: 'Contato gerente receber confirmação de pedido 3', tipo: 'gerente' },
  { key: 'Contato gerente receber confirmação de pedido 4', tipo: 'gerente' },
  { key: 'Contato gerente receber confirmação de pedido 5', tipo: 'gerente' }
];

const CSV_FILES = {
  clientes: 'Relação de clientes pedido minimo e contato - Relação de clientes pedido mini.csv',
  diasEntrega: 'Relação de clientes pedido minimo e contato - DIA DE ENTREGA.csv',
  produtosEmpenho: 'ProdutosEmpenhoTeste - ProdutosEmpenhoTeste (1) (1).csv',
  clientesEmpenho: 'ClientesEmpenho  - ClientesEmpenhoTeste (1).csv'
};

/** @param {string} text */
function parseCsv(text) {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter((l) => l.trim());
  return lines.map((line) => {
    const out = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        inQ = !inQ;
        continue;
      }
      if (c === ',' && !inQ) {
        out.push(cur.trim());
        cur = '';
        continue;
      }
      cur += c;
    }
    out.push(cur.trim());
    return out;
  });
}

/** @param {string} dir @param {string} filename */
function readCsv(dir, filename) {
  const full = path.join(dir, filename);
  if (!fs.existsSync(full)) throw new Error(`Arquivo não encontrado: ${full}`);
  const rows = parseCsv(fs.readFileSync(full, 'utf8'));
  const header = rows[0];
  const data = rows.slice(1).map((cells) => {
    /** @type {Record<string, string>} */
    const obj = {};
    header.forEach((h, i) => {
      obj[h.trim()] = (cells[i] ?? '').trim();
    });
    return obj;
  });
  return data;
}

/** @param {string} raw */
function parseValor(raw) {
  let s = String(raw || '').trim();
  s = s.replace(/^R\$\s*/i, '').replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** @param {string} raw */
function parseDateBr(raw) {
  const s = String(raw || '').trim();
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const [, mm, dd, yyyy] = m;
  return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
}

/** @param {string} x */
function flag(x) {
  return String(x || '').trim().toUpperCase() === 'X';
}

/** @param {object} row */
function mapEmpenhoProduct(row) {
  const un = String(row.un_medida || 'KG').toUpperCase();
  const legacy = Number(row.valor);
  const vKg = row.valor_kg != null ? Number(row.valor_kg) : NaN;
  const vPack = row.valor_pacote != null ? Number(row.valor_pacote) : NaN;

  let priceKg = Number.isFinite(vKg) ? vKg : un === 'KG' && Number.isFinite(legacy) ? legacy : null;
  let pricePack =
    Number.isFinite(vPack) ? vPack : un !== 'KG' && Number.isFinite(legacy) ? legacy : null;

  const hasKg = priceKg != null && priceKg > 0;
  const hasPack = pricePack != null && pricePack > 0;
  const unitLabel = String(row.unidade_pacote || (un !== 'KG' ? row.un_medida : 'CX') || 'cx')
    .trim()
    .toLowerCase();

  if (!hasKg && !hasPack && Number.isFinite(legacy)) {
    if (un === 'KG') priceKg = legacy;
    else pricePack = legacy;
  }

  const allowKg = hasKg || (priceKg != null && priceKg > 0);
  const allowPack = hasPack || (pricePack != null && pricePack > 0);

  const packUnit = String(row.unidade_pacote || (un !== 'KG' ? row.un_medida : 'CX') || 'CX')
    .trim()
    .toUpperCase();

  const corte = row.corte != null && String(row.corte).trim() !== '' ? String(row.corte).trim() : '';
  const espessura = row.espessura != null && String(row.espessura).trim() !== '' ? String(row.espessura).trim() : '';

  const nomeProduto =
    row.nome_produto != null && String(row.nome_produto).trim() !== ''
      ? String(row.nome_produto).trim()
      : '';

  return {
    id: String(row.codigo_produto),
    name: row.descricao,
    nomeProduto,
    image: '',
    priceKg: allowKg ? Number(priceKg) : 0,
    pricePack: allowPack ? Number(pricePack) : 0,
    unitLabel: unitLabel || 'cx',
    packUnit,
    packWeightKg: row.peso_pacote_kg != null ? Number(row.peso_pacote_kg) : null,
    corte,
    espessura,
    unitMedida: un,
    allowKg,
    allowPack,
    defaultMode: allowKg ? 'kg' : 'pack'
  };
}

/**
 * @param {string} telefoneRaw
 */
/**
 * @param {string} cnpjRaw
 */
export async function findClientsByCnpj(cnpjRaw) {
  const cnpj = normalizeCnpjDigits(cnpjRaw);
  if (cnpj.length !== 14) return [];

  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT DISTINCT c.codigo, c.razao_social, c.fantasia, ce.id_empenho
     FROM ref_clientes c
     LEFT JOIN ref_clientes_empenho ce ON ce.cliente_codigo = c.codigo
     WHERE c.cnpj_digits = $1
     ORDER BY c.fantasia, c.codigo`,
    [cnpj]
  );

  return rows.map((r) => ({
    clienteCodigo: r.codigo,
    razaoSocial: r.razao_social,
    fantasia: r.fantasia,
    empenhoId: r.id_empenho || null
  }));
}

/**
 * Resolve códigos de loja a partir do login (CNPJ, telefone ou código).
 * @param {string} loginRaw
 * @returns {Promise<string[]>}
 */
export async function resolveBuyerCodigosByLogin(loginRaw) {
  const raw = String(loginRaw || '').trim();
  if (!raw) return [];

  const kind = classifyBuyerLogin(raw);
  const digits = raw.replace(/\D/g, '');

  if (kind === 'cnpj') {
    const opts = await findClientsByCnpj(digits);
    return opts.map((o) => o.clienteCodigo);
  }

  if (kind === 'phone') {
    const opts = await findClientsByPhone(digits);
    return opts.map((o) => o.clienteCodigo);
  }

  const ref = await getRefCliente(raw);
  if (ref) return [raw];

  if (digits && digits !== raw) {
    const refDigits = await getRefCliente(digits);
    if (refDigits) return [digits];
  }

  return [];
}

export async function findClientsByPhone(telefoneRaw) {
  const phone = coercePhoneDigits(telefoneRaw);
  if (phone.length < 10) return [];

  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT DISTINCT c.codigo, c.razao_social, c.fantasia, ce.id_empenho
     FROM ref_cliente_telefones t
     JOIN ref_clientes c ON c.codigo = t.cliente_codigo
     LEFT JOIN ref_clientes_empenho ce ON ce.cliente_codigo = c.codigo
     WHERE t.telefone_digits = $1
     ORDER BY c.fantasia, c.codigo`,
    [phone]
  );

  /** @type {Map<string, object>} */
  const byCodigo = new Map();
  for (const r of rows) {
    if (!byCodigo.has(r.codigo)) {
      byCodigo.set(r.codigo, {
        clienteCodigo: r.codigo,
        razaoSocial: r.razao_social,
        fantasia: r.fantasia,
        empenhoId: r.id_empenho || null
      });
    } else if (r.id_empenho && !byCodigo.get(r.codigo).empenhoId) {
      byCodigo.get(r.codigo).empenhoId = r.id_empenho;
    }
  }
  return [...byCodigo.values()];
}

/**
 * @param {string} emailRaw
 */
export async function findClientsByEmail(emailRaw) {
  const email = normalizeEmail(emailRaw);
  if (!email || !isValidEmail(email)) return [];

  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT DISTINCT c.codigo, c.razao_social, c.fantasia, c.email, ce.id_empenho
     FROM ref_clientes c
     LEFT JOIN ref_clientes_empenho ce ON ce.cliente_codigo = c.codigo
     WHERE lower(trim(c.email)) = $1
     ORDER BY c.fantasia, c.codigo`,
    [email]
  );

  /** @type {Map<string, object>} */
  const byCodigo = new Map();
  for (const r of rows) {
    if (!byCodigo.has(r.codigo)) {
      byCodigo.set(r.codigo, {
        clienteCodigo: r.codigo,
        razaoSocial: r.razao_social,
        fantasia: r.fantasia,
        email: r.email,
        empenhoId: r.id_empenho || null
      });
    } else if (r.id_empenho && !byCodigo.get(r.codigo).empenhoId) {
      byCodigo.get(r.codigo).empenhoId = r.id_empenho;
    }
  }
  return [...byCodigo.values()];
}

/**
 * Atualiza e-mail do cliente (opcional). Comprador ou admin.
 * @param {string} clienteCodigo
 * @param {string|null|undefined} emailRaw vazio = remove
 */
/**
 * @param {import('pg').Pool|import('pg').PoolClient} db
 * @param {string} email
 * @param {string} codigo
 */
async function assertRefEmailNotDuplicate(db, email, codigo) {
  if (!email) return;
  const { rows } = await db.query(
    `SELECT codigo, fantasia FROM ref_clientes WHERE lower(trim(email)) = $1 AND codigo <> $2 LIMIT 1`,
    [email, codigo]
  );
  if (rows[0]) {
    const label = rows[0].fantasia || rows[0].codigo;
    throw Object.assign(
      new Error(`Este e-mail já está na loja ${rows[0].codigo} (${label}). Cada login precisa ser único.`),
      { statusCode: 409 }
    );
  }
  const adminId = await getActiveStoreAdminIdByRefCodigo(db, codigo);
  await assertStoreUserLoginUnique(db, { email, excludeUserId: adminId });
}

/**
 * @param {import('pg').Pool|import('pg').PoolClient} db
 * @param {string} codigo
 */
export async function assertGerenteRefLoginAvailable(codigo) {
  const pool = getPool();
  await assertGerenteRefLoginAvailableTx(pool, codigo);
}

async function assertGerenteRefLoginAvailableTx(db, codigo) {
  const { rows: refRows } = await db.query(
    `SELECT email FROM ref_clientes WHERE codigo = $1 LIMIT 1`,
    [codigo]
  );
  const emailRaw = refRows[0]?.email;
  const email =
    emailRaw && String(emailRaw).trim() && isValidEmail(normalizeEmail(emailRaw))
      ? normalizeEmail(emailRaw)
      : null;
  if (!email) return;
  const adminId = await getActiveStoreAdminIdByRefCodigo(db, codigo);
  await assertStoreUserLoginUnique(db, { email, excludeUserId: adminId });
}

/**
 * Sincroniza e-mail do gerente (store_admin) com o cadastro da loja.
 * @param {string} clienteCodigo
 * @param {string|null} email
 */
export async function syncStoreAdminLoginEmail(clienteCodigo, email) {
  const codigo = String(clienteCodigo || '').trim();
  if (!codigo) return;

  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT su.id, su.email
     FROM store_users su
     JOIN clients cl ON cl.id = su.client_id
     WHERE cl.ref_codigo = $1 AND su.role = 'store_admin' AND su.active = true
     LIMIT 1`,
    [codigo]
  );
  const admin = rows[0];
  if (!admin) return;

  const nextEmail = email || `loja_${codigo}@atacado.local`;
  if (email) {
    await assertStoreUserLoginUnique(pool, { email, excludeUserId: admin.id });
  }
  await pool.query(`UPDATE store_users SET email = $2, updated_at = now() WHERE id = $1`, [admin.id, nextEmail]);
}

export async function updateClienteEmail(clienteCodigo, emailRaw, opts = {}) {
  const codigo = String(clienteCodigo || '').trim();
  if (!codigo) throw Object.assign(new Error('clienteCodigo obrigatorio'), { statusCode: 400 });

  const email = emailRaw == null || String(emailRaw).trim() === '' ? null : normalizeEmail(emailRaw);
  if (email && !isValidEmail(email)) {
    throw Object.assign(new Error('E-mail invalido'), { statusCode: 400 });
  }

  const pool = getPool();
  await assertRefEmailNotDuplicate(pool, email, codigo);

  await pool.query(
    `INSERT INTO ref_clientes (codigo, razao_social) VALUES ($1, $2) ON CONFLICT (codigo) DO NOTHING`,
    [codigo, codigo]
  );
  await pool.query(`UPDATE ref_clientes SET email = $2 WHERE codigo = $1`, [codigo, email]);

  if (opts.syncStoreAdmin !== false) {
    await syncStoreAdminLoginEmail(codigo, email);
  }

  return getRefCliente(codigo);
}

/**
 * @param {string} clienteCodigo
 */
export async function getEmpenhoForCliente(clienteCodigo) {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT id_empenho, razao_nome FROM ref_clientes_empenho
     WHERE cliente_codigo = $1 ORDER BY id_empenho LIMIT 1`,
    [clienteCodigo]
  );
  return rows[0] || null;
}

/**
 * @param {string} clienteCodigo
 */
export async function getRefCliente(clienteCodigo) {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT codigo, razao_social, fantasia, identificacao, pedido_minimo, email, cnpj_digits
     FROM ref_clientes WHERE codigo = $1`,
    [clienteCodigo]
  );
  return rows[0] || null;
}

/**
 * @param {string} clienteCodigo
 */
export async function getDeliveryDays(clienteCodigo) {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT cliente_codigo, segunda, terca, quarta, quinta, sexta, sabado, observacao
     FROM ref_dias_entrega WHERE cliente_codigo = $1`,
    [clienteCodigo]
  );
  const r = rows[0];
  if (!r) return null;
  return {
    clienteCodigo: r.cliente_codigo,
    segunda: r.segunda,
    terca: r.terca,
    quarta: r.quarta,
    quinta: r.quinta,
    sexta: r.sexta,
    sabado: r.sabado,
    observacao: r.observacao || ''
  };
}

/**
 * @param {string} empenhoId
 */
export async function listProductsForEmpenho(empenhoId) {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT id_empenho, codigo_produto, descricao, nome_produto, valor, un_medida, valor_kg, valor_pacote, unidade_pacote, peso_pacote_kg, corte, espessura
     FROM ref_produtos_empenho WHERE id_empenho = $1 ORDER BY descricao`,
    [empenhoId]
  );
  return rows.map(mapEmpenhoProduct);
}

/**
 * Catálogo com cache em memória (60s) — acelera reabertura da tela de pedido.
 * @param {string} empenhoId
 */
export async function listProductsForEmpenhoCached(empenhoId) {
  const key = String(empenhoId || '');
  const hit = catalogCacheByEmpenho.get(key);
  if (hit && Date.now() - hit.at < CATALOG_CACHE_MS) {
    return hit.products;
  }
  const products = await listProductsForEmpenho(empenhoId);
  catalogCacheByEmpenho.set(key, { at: Date.now(), products });
  return products;
}

/**
 * @param {string} empenhoId @param {string} productId
 */
export async function getEmpenhoProduct(empenhoId, productId) {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT id_empenho, codigo_produto, descricao, nome_produto, valor, un_medida, valor_kg, valor_pacote, unidade_pacote, peso_pacote_kg, corte, espessura
     FROM ref_produtos_empenho WHERE id_empenho = $1 AND codigo_produto = $2`,
    [empenhoId, productId]
  );
  return rows[0] ? mapEmpenhoProduct(rows[0]) : null;
}

/**
 * Garante linha em clients para gravar senha (mesmo sem empenho vinculado ainda).
 * @param {string} clienteCodigo
 */
export async function ensureClientRowForAuth(clienteCodigo) {
  const pool = getPool();
  const { rows: existing } = await pool.query(
    `SELECT id FROM clients WHERE ref_codigo = $1 AND active = true LIMIT 1`,
    [clienteCodigo]
  );
  if (existing[0]) return existing[0];

  const ref = await getRefCliente(clienteCodigo);
  if (!ref) {
    throw Object.assign(new Error('Loja nao encontrada'), { statusCode: 404 });
  }

  const emp = await getEmpenhoForCliente(clienteCodigo);
  if (emp) return ensureClientFromRef(clienteCodigo);

  const cnpjRef = ref.cnpj_digits ? normalizeCnpjDigits(ref.cnpj_digits) : '';
  const cnpj = cnpjRef.length === 14 ? cnpjRef : syntheticCnpjForRefCodigo(clienteCodigo);
  const { rows } = await pool.query(
    `INSERT INTO clients (cnpj_digits, razao_social, empenho_id, empenho_label, ref_codigo, active)
     VALUES ($1, $2, '__pending__', 'Empenho pendente', $3, true)
     ON CONFLICT (cnpj_digits) DO UPDATE SET
       ref_codigo = EXCLUDED.ref_codigo,
       razao_social = EXCLUDED.razao_social,
       active = true
     RETURNING id`,
    [cnpj, ref.fantasia || ref.razao_social, clienteCodigo]
  );
  return rows[0];
}

/**
 * Garante linha em `clients` para o código de referência.
 * @param {string} clienteCodigo
 */
export async function ensureClientFromRef(clienteCodigo) {
  const pool = getPool();
  const { rows: existing } = await pool.query(
    `SELECT id, cnpj_digits, razao_social, empenho_id, empenho_label, ref_codigo
     FROM clients WHERE ref_codigo = $1 AND active = true LIMIT 1`,
    [clienteCodigo]
  );
  if (existing[0]) return existing[0];

  const ref = await getRefCliente(clienteCodigo);
  const emp = await getEmpenhoForCliente(clienteCodigo);
  if (!ref) {
    const err = new Error('Cliente nao encontrado');
    // @ts-ignore
    err.statusCode = 404;
    throw err;
  }
  if (!emp) {
    const err = new Error('Empenho nao configurado para este cliente');
    // @ts-ignore
    err.statusCode = 400;
    throw err;
  }

  const cnpjRef = ref.cnpj_digits ? normalizeCnpjDigits(ref.cnpj_digits) : '';
  const cnpj = cnpjRef.length === 14 ? cnpjRef : syntheticCnpjForRefCodigo(clienteCodigo);
  const label = `Empenho ${emp.id_empenho}`;

  const { rows: byRef } = await pool.query(
    `SELECT id, cnpj_digits FROM clients WHERE ref_codigo = $1 LIMIT 1`,
    [clienteCodigo]
  );

  if (byRef[0] && byRef[0].cnpj_digits !== cnpj) {
    const { rows: updated } = await pool.query(
      `UPDATE clients SET
         cnpj_digits = $2,
         razao_social = $3,
         empenho_id = $4,
         empenho_label = $5,
         active = true
       WHERE id = $1
       RETURNING id, cnpj_digits, razao_social, empenho_id, empenho_label, ref_codigo`,
      [byRef[0].id, cnpj, ref.fantasia || ref.razao_social, emp.id_empenho, label]
    );
    if (updated[0]) return updated[0];
  }

  const { rows } = await pool.query(
    `INSERT INTO clients (cnpj_digits, razao_social, empenho_id, empenho_label, ref_codigo, active)
     VALUES ($1, $2, $3, $4, $5, true)
     ON CONFLICT (cnpj_digits) DO UPDATE SET
       razao_social = EXCLUDED.razao_social,
       empenho_id = EXCLUDED.empenho_id,
       empenho_label = EXCLUDED.empenho_label,
       ref_codigo = EXCLUDED.ref_codigo,
       active = true
     RETURNING id, cnpj_digits, razao_social, empenho_id, empenho_label, ref_codigo`,
    [cnpj, ref.fantasia || ref.razao_social, emp.id_empenho, label, clienteCodigo]
  );
  return rows[0];
}

/**
 * Atualiza `clients` com CNPJ/razão da planilha (fonte de verdade) — usado em /auth/me.
 * @param {string} clienteCodigo
 */
/**
 * @param {import('pg').PoolClient} pgClient
 * @param {string} clienteCodigo
 */
async function syncActiveClientFromRefTx(pgClient, clienteCodigo) {
  const codigo = String(clienteCodigo || '').trim();
  if (!codigo) return null;

  const ref = await getRefCliente(codigo);
  if (!ref) return null;

  const { rows: existing } = await pgClient.query(
    `SELECT id, cnpj_digits, razao_social, empenho_id, empenho_label, ref_codigo
     FROM clients WHERE ref_codigo = $1 AND active = true LIMIT 1`,
    [codigo]
  );
  if (!existing[0]) return null;

  const cnpjRef = ref.cnpj_digits ? normalizeCnpjDigits(ref.cnpj_digits) : '';
  const cnpj = cnpjRef.length === 14 ? cnpjRef : syntheticCnpjForRefCodigo(codigo);
  const razao = ref.fantasia || ref.razao_social || existing[0].razao_social;

  if (cnpjRef.length === 14) {
    const { rows: conflict } = await pgClient.query(
      `SELECT cl.ref_codigo, rc.fantasia
       FROM clients cl
       LEFT JOIN ref_clientes rc ON rc.codigo = cl.ref_codigo
       WHERE cl.cnpj_digits = $1 AND cl.ref_codigo <> $2 AND cl.active = true
       LIMIT 1`,
      [cnpj, codigo]
    );
    if (conflict[0]) {
      const label = conflict[0].fantasia || conflict[0].ref_codigo;
      throw Object.assign(
        new Error(`CNPJ já vinculado à loja ${conflict[0].ref_codigo} (${label})`),
        { statusCode: 409 }
      );
    }
  }

  const { rows } = await pgClient.query(
    `UPDATE clients SET
       cnpj_digits = $2,
       razao_social = $3
     WHERE id = $1
     RETURNING id, cnpj_digits, razao_social, empenho_id, empenho_label, ref_codigo`,
    [existing[0].id, cnpj, razao]
  );
  return rows[0] || null;
}

export async function syncActiveClientFromRef(clienteCodigo) {
  const pool = getPool();
  const client = await pool.connect();
  try {
    return await syncActiveClientFromRefTx(client, clienteCodigo);
  } finally {
    client.release();
  }
}

/**
 * @param {import('pg').PoolClient} pgClient
 * @param {string} cnpjDigits
 * @param {string} codigo
 */
async function assertCnpjNotDuplicateTx(pgClient, cnpjDigits, codigo) {
  if (!cnpjDigits) return;
  const { rows } = await pgClient.query(
    `SELECT codigo, fantasia FROM ref_clientes WHERE cnpj_digits = $1 AND codigo <> $2 LIMIT 1`,
    [cnpjDigits, codigo]
  );
  if (rows[0]) {
    const label = rows[0].fantasia || rows[0].codigo;
    throw Object.assign(
      new Error(`CNPJ já cadastrado na loja ${rows[0].codigo} (${label})`),
      { statusCode: 409 }
    );
  }
}

function mapPgCnpjError(e) {
  if (e?.code === '23505' && String(e.constraint || e.detail || '').includes('cnpj')) {
    return Object.assign(new Error('CNPJ já cadastrado em outra loja.'), { statusCode: 409 });
  }
  return e;
}

function mapPgEmailError(e) {
  const hint = String(e?.constraint || e?.detail || '');
  if (e?.code === '23505' && hint.includes('email')) {
    return Object.assign(new Error('Este e-mail já está em outro cadastro.'), { statusCode: 409 });
  }
  return e;
}

// --- Admin CRUD: dias de entrega ---

export async function listAllDeliveryDays() {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT c.codigo AS cliente_codigo, c.fantasia, c.razao_social,
            COALESCE(d.segunda, false) AS segunda,
            COALESCE(d.terca, false) AS terca,
            COALESCE(d.quarta, false) AS quarta,
            COALESCE(d.quinta, false) AS quinta,
            COALESCE(d.sexta, false) AS sexta,
            COALESCE(d.sabado, false) AS sabado,
            COALESCE(d.observacao, '') AS observacao
     FROM ref_clientes c
     LEFT JOIN ref_dias_entrega d ON d.cliente_codigo = c.codigo
     ORDER BY COALESCE(NULLIF(trim(c.fantasia), ''), NULLIF(trim(c.razao_social), ''), c.codigo), c.codigo`
  );
  return rows.map((r) => ({
    clienteCodigo: r.cliente_codigo,
    fantasia: r.fantasia || '',
    razaoSocial: r.razao_social || '',
    segunda: r.segunda,
    terca: r.terca,
    quarta: r.quarta,
    quinta: r.quinta,
    sexta: r.sexta,
    sabado: r.sabado,
    observacao: r.observacao || ''
  }));
}

/**
 * @param {object} body
 */
export async function upsertDeliveryDays(body) {
  const codigo = String(body.clienteCodigo || '').trim();
  if (!codigo) {
    const err = new Error('clienteCodigo obrigatorio');
    // @ts-ignore
    err.statusCode = 400;
    throw err;
  }

  const pool = getPool();
  await pool.query(
    `INSERT INTO ref_clientes (codigo, razao_social, fantasia, identificacao, pedido_minimo)
     VALUES ($1, $2, '', '', '')
     ON CONFLICT (codigo) DO NOTHING`,
    [codigo, body.razaoSocial || body.fantasia || `Cliente ${codigo}`]
  );

  await pool.query(
    `INSERT INTO ref_dias_entrega (
       cliente_codigo, segunda, terca, quarta, quinta, sexta, sabado, observacao
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (cliente_codigo) DO UPDATE SET
       segunda = EXCLUDED.segunda,
       terca = EXCLUDED.terca,
       quarta = EXCLUDED.quarta,
       quinta = EXCLUDED.quinta,
       sexta = EXCLUDED.sexta,
       sabado = EXCLUDED.sabado,
       observacao = EXCLUDED.observacao`,
    [
      codigo,
      Boolean(body.segunda),
      Boolean(body.terca),
      Boolean(body.quarta),
      Boolean(body.quinta),
      Boolean(body.sexta),
      Boolean(body.sabado),
      String(body.observacao || '')
    ]
  );

  await syncActiveClientFromRef(codigo);
  invalidateAllBuyerCaches();
  return getDeliveryDays(codigo);
}

/** @param {string} clienteCodigo */
export async function deleteDeliveryDays(clienteCodigo) {
  const pool = getPool();
  await pool.query('DELETE FROM ref_dias_entrega WHERE cliente_codigo = $1', [clienteCodigo]);
}

// --- Admin: clientes, telefones, empenhos, produtos ---

export async function listRefClientes() {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT c.codigo, c.data_atualizacao, c.razao_social, c.fantasia, c.identificacao, c.pedido_minimo, c.email,
            c.cnpj_digits,
            (SELECT ce.id_empenho FROM ref_clientes_empenho ce
             WHERE ce.cliente_codigo = c.codigo ORDER BY ce.id_empenho LIMIT 1) AS id_empenho,
            (SELECT t.telefone_digits FROM ref_cliente_telefones t
             WHERE t.cliente_codigo = c.codigo
             ORDER BY CASE WHEN t.tipo = 'principal' THEN 0 ELSE 1 END, t.id
             LIMIT 1) AS telefone_principal,
            EXISTS (
              SELECT 1 FROM clients cl
              WHERE cl.ref_codigo = c.codigo AND cl.active AND cl.password_hash IS NOT NULL
            ) OR EXISTS (
              SELECT 1 FROM store_users su
              JOIN clients cl2 ON cl2.id = su.client_id
              WHERE cl2.ref_codigo = c.codigo AND cl2.active AND su.active
            ) AS tem_senha,
            EXISTS (
              SELECT 1 FROM clients cl
              WHERE cl.ref_codigo = c.codigo AND cl.active AND cl.password_copy_enc IS NOT NULL
            ) AS tem_vault_senha,
            (SELECT COUNT(*)::int
             FROM store_users su
             JOIN clients cl ON cl.id = su.client_id
             WHERE cl.ref_codigo = c.codigo AND cl.active AND su.active) AS funcionarios_count
     FROM ref_clientes c ORDER BY c.fantasia, c.codigo`
  );
  return rows.map((r) => ({
    codigo: r.codigo,
    dataAtualizacao: r.data_atualizacao,
    razaoSocial: r.razao_social,
    fantasia: r.fantasia,
    identificacao: r.identificacao,
    pedidoMinimo: r.pedido_minimo,
    email: r.email || '',
    cnpj: r.cnpj_digits || '',
    telefone: r.telefone_principal || '',
    idEmpenho: r.id_empenho || '',
    temSenha: Boolean(r.tem_senha),
    temVaultSenha: Boolean(r.tem_vault_senha),
    funcionariosCount: Number(r.funcionarios_count) || 0
  }));
}

/** Índice de empenhos com contagens (painel “por empenho”). */
export async function listEmpenhosIndex() {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT reg.id_empenho, reg.nome, reg.ativo,
            COUNT(DISTINCT ce.cliente_codigo)::int AS clientes,
            COUNT(DISTINCT p.codigo_produto)::int AS produtos
     FROM ref_empenhos reg
     LEFT JOIN ref_clientes_empenho ce ON ce.id_empenho = reg.id_empenho
     LEFT JOIN ref_produtos_empenho p ON p.id_empenho = reg.id_empenho
     GROUP BY reg.id_empenho, reg.nome, reg.ativo
     ORDER BY reg.ativo DESC, reg.id_empenho`
  );
  return rows.map((r) => ({
    idEmpenho: r.id_empenho,
    nome: r.nome || '',
    ativo: Boolean(r.ativo),
    clientes: r.clientes,
    produtos: r.produtos
  }));
}

/**
 * @param {string} idEmpenho
 * @param {string} [nome]
 */
export async function createEmpenho(idEmpenho, nome = '') {
  const id = String(idEmpenho || '').trim();
  if (!id) throw Object.assign(new Error('Código do empenho obrigatório'), { statusCode: 400 });
  const pool = getPool();
  await pool.query(
    `INSERT INTO ref_empenhos (id_empenho, nome, ativo) VALUES ($1, $2, true)
     ON CONFLICT (id_empenho) DO UPDATE SET nome = COALESCE(NULLIF(EXCLUDED.nome, ''), ref_empenhos.nome)`,
    [id, String(nome || '').trim()]
  );
  return listEmpenhosIndex().then((items) => items.find((i) => i.idEmpenho === id));
}

/**
 * @param {string} idEmpenho
 * @param {boolean} ativo
 */
export async function setEmpenhoAtivo(idEmpenho, ativo) {
  const id = String(idEmpenho || '').trim();
  if (!id) throw Object.assign(new Error('Código do empenho obrigatório'), { statusCode: 400 });
  const pool = getPool();
  const { rowCount } = await pool.query(`UPDATE ref_empenhos SET ativo = $2 WHERE id_empenho = $1`, [id, Boolean(ativo)]);
  if (!rowCount) {
    throw Object.assign(new Error('Empenho não encontrado'), { statusCode: 404 });
  }
  return listEmpenhosIndex().then((items) => items.find((i) => i.idEmpenho === id));
}

/**
 * Garante telefone principal da loja.
 * @param {import('pg').PoolClient} client
 * @param {string} clienteCodigo
 * @param {string} telefoneRaw
 */
async function upsertTelefonePrincipal(client, clienteCodigo, telefoneRaw) {
  const telefone = coercePhoneDigits(telefoneRaw);
  if (telefone.length < 10) return;

  const { rows: existing } = await client.query(
    `SELECT id FROM ref_cliente_telefones
     WHERE cliente_codigo = $1 AND tipo = 'principal' LIMIT 1`,
    [clienteCodigo]
  );

  if (existing[0]) {
    await client.query(`UPDATE ref_cliente_telefones SET telefone_digits = $2 WHERE id = $1`, [
      existing[0].id,
      telefone
    ]);
    return;
  }

  await client.query(
    `INSERT INTO ref_cliente_telefones (cliente_codigo, telefone_digits, tipo, coluna_origem)
     VALUES ($1, $2, 'principal', 'admin')`,
    [clienteCodigo, telefone]
  );
}

/**
 * Remove telefone principal da loja (planilha em branco).
 * @param {import('pg').PoolClient} client
 * @param {string} clienteCodigo
 */
async function clearTelefonePrincipal(client, clienteCodigo) {
  await client.query(
    `DELETE FROM ref_cliente_telefones WHERE cliente_codigo = $1 AND tipo = 'principal'`,
    [clienteCodigo]
  );
}

/**
 * E-mail, telefone e senha — deve rodar só após ref_clientes estar commitado.
 * @param {object} body
 */
async function finalizeLojaAdminSideEffects(body) {
  const codigo = String(body.codigo || '').trim();
  if (!codigo) return;

  const emailFieldProvided = body.email !== undefined;
  const emailValue = emailFieldProvided
    ? body.email != null && String(body.email).trim() !== ''
      ? normalizeEmail(body.email)
      : null
    : undefined;

  const telefoneFieldProvided = body.telefone !== undefined;
  const telefoneDigits = telefoneFieldProvided
    ? body.telefone != null && String(body.telefone).trim() !== ''
      ? normalizePhoneDigits(body.telefone)
      : ''
    : undefined;
  const telefoneValue =
    telefoneDigits && telefoneDigits.length >= 10 ? telefoneDigits : telefoneFieldProvided ? null : undefined;

  if (emailFieldProvided) {
    try {
      await syncStoreAdminLoginEmail(codigo, emailValue);
    } catch (e) {
      throw mapPgStoreUserLoginError(mapPgEmailError(e));
    }
  }

  if (telefoneFieldProvided) {
    try {
      await syncStoreAdminLoginPhone(codigo, telefoneValue);
    } catch (e) {
      throw mapPgStoreUserLoginError(e);
    }
  }

  const senhaField = body.senha ?? body.novaSenha;
  if (senhaField === undefined) return;

  const plain = String(senhaField || '').trim();
  await ensureClientRowForAuth(codigo);
  const poolPw = getPool();
  if (!plain) {
    await poolPw.query(
      `UPDATE clients SET password_hash = NULL, password_updated_at = NULL, password_copy_enc = NULL WHERE ref_codigo = $1`,
      [codigo]
    );
    await storePasswordCopyEnc(codigo, null);
    await poolPw.query(
      `UPDATE store_users su
       SET active = false, updated_at = now()
       WHERE su.client_id IN (SELECT id FROM clients WHERE ref_codigo = $1)`,
      [codigo]
    );
    return;
  }

  if (plain.length < 6) {
    throw Object.assign(new Error('Senha deve ter no mínimo 6 caracteres'), { statusCode: 400 });
  }
  const hash = await pwd.hashPassword(plain);
  await poolPw.query(
    `UPDATE clients SET password_hash = $2, password_updated_at = now() WHERE ref_codigo = $1`,
    [codigo, hash]
  );
  const enc = encryptPasswordForCopy(plain);
  await poolPw.query(
    `UPDATE store_users su
     SET password_hash = $2, password_copy_enc = $3, active = true, updated_at = now()
     WHERE su.client_id IN (SELECT id FROM clients WHERE ref_codigo = $1)`,
    [codigo, hash, enc]
  );
  const { rows: suRows } = await poolPw.query(
    `SELECT id FROM store_users WHERE client_id IN (SELECT id FROM clients WHERE ref_codigo = $1)`,
    [codigo]
  );
  for (const su of suRows) {
    await storeUserPasswordCopyEnc(su.id, plain);
  }
  await storePasswordCopyEnc(codigo, plain);
  await assertGerenteRefLoginAvailableTx(poolPw, codigo);
  await poolPw.query(
    `INSERT INTO store_users (client_id, role, name, email, phone_digits, password_hash, active)
     SELECT cl.id, 'store_admin',
            COALESCE(NULLIF(trim(rc.fantasia), ''), NULLIF(trim(rc.razao_social), ''), 'Admin da loja'),
            COALESCE(NULLIF(lower(trim(rc.email)), ''), CONCAT('loja_', rc.codigo, '@atacado.local')),
            (SELECT t.telefone_digits FROM ref_cliente_telefones t WHERE t.cliente_codigo = rc.codigo ORDER BY CASE WHEN t.tipo='principal' THEN 0 ELSE 1 END, t.id LIMIT 1),
            $2, true
     FROM clients cl
     LEFT JOIN ref_clientes rc ON rc.codigo = cl.ref_codigo
     WHERE cl.ref_codigo = $1
       AND NOT EXISTS (
         SELECT 1 FROM store_users su
         WHERE su.client_id = cl.id
           AND su.role = 'store_admin'
       )`,
    [codigo, hash]
  );
}

/**
 * Cadastro completo de loja (dados + telefone principal + senha opcional).
 * @param {object} body
 * @param {{ pgClient?: import('pg').PoolClient, skipCache?: boolean }} [opts]
 */
export async function upsertLojaAdmin(body, opts = {}) {
  const codigo = String(body.codigo || '').trim();
  if (!codigo) throw Object.assign(new Error('codigo obrigatorio'), { statusCode: 400 });

  const cnpjFieldProvided = body.cnpj !== undefined;
  const cnpjDigits = cnpjFieldProvided
    ? body.cnpj != null && String(body.cnpj).trim() !== ''
      ? parseCnpjForStore(body.cnpj, codigo)
      : null
    : undefined;

  const emailFieldProvided = body.email !== undefined;
  const emailValue = emailFieldProvided
    ? body.email != null && String(body.email).trim() !== ''
      ? normalizeEmail(body.email)
      : null
    : undefined;
  if (emailFieldProvided && emailValue && !isValidEmail(emailValue)) {
    throw Object.assign(new Error('E-mail inválido'), { statusCode: 400 });
  }

  const telefoneFieldProvided = body.telefone !== undefined;
  const telefoneDigits = telefoneFieldProvided
    ? body.telefone != null && String(body.telefone).trim() !== ''
      ? normalizePhoneDigits(body.telefone)
      : ''
    : undefined;
  const telefoneValue =
    telefoneDigits && telefoneDigits.length >= 10 ? telefoneDigits : telefoneFieldProvided ? null : undefined;

  const pool = getPool();
  const externalClient = opts.pgClient || null;
  const client = externalClient || (await pool.connect());
  const ownTx = !externalClient;

  try {
    if (ownTx) await client.query('BEGIN');

    if (cnpjFieldProvided && cnpjDigits) {
      await assertCnpjNotDuplicateTx(client, cnpjDigits, codigo);
    }
    if (emailFieldProvided && emailValue) {
      await assertRefEmailNotDuplicate(client, emailValue, codigo);
    }

    await client.query(
      `INSERT INTO ref_clientes (codigo, data_atualizacao, razao_social, fantasia, identificacao, pedido_minimo, email, cnpj_digits)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (codigo) DO UPDATE SET
         data_atualizacao = EXCLUDED.data_atualizacao,
         razao_social = EXCLUDED.razao_social,
         fantasia = EXCLUDED.fantasia,
         identificacao = EXCLUDED.identificacao,
         pedido_minimo = EXCLUDED.pedido_minimo,
         email = CASE WHEN $9::boolean THEN $7 ELSE ref_clientes.email END,
         cnpj_digits = CASE WHEN $10::boolean THEN $8 ELSE ref_clientes.cnpj_digits END`,
      [
        codigo,
        body.dataAtualizacao || null,
        body.razaoSocial || '',
        body.fantasia || '',
        body.identificacao || '',
        body.pedidoMinimo || '',
        emailFieldProvided ? emailValue : null,
        cnpjFieldProvided ? cnpjDigits : null,
        emailFieldProvided,
        cnpjFieldProvided
      ]
    );

    if (telefoneFieldProvided) {
      if (telefoneValue) {
        await upsertTelefonePrincipal(client, codigo, telefoneValue);
      } else {
        await clearTelefonePrincipal(client, codigo);
      }
    }

    await syncActiveClientFromRefTx(client, codigo);

    if (ownTx) await client.query('COMMIT');
  } catch (e) {
    if (ownTx) await client.query('ROLLBACK');
    throw mapPgStoreUserLoginError(mapPgEmailError(mapPgCnpjError(e)));
  } finally {
    if (ownTx) client.release();
  }

  // Bulk save usa pgClient compartilhado: side effects só após COMMIT (ver bulkUpsertRefClientes).
  if (externalClient) {
    return null;
  }

  if (!opts.skipCache) invalidateAllBuyerCaches();
  await finalizeLojaAdminSideEffects(body);

  return listRefClientes().then((items) => items.find((i) => i.codigo === codigo) || null);
}

export async function upsertRefCliente(body) {
  await upsertLojaAdmin(body);
  return getRefCliente(String(body.codigo || '').trim());
}

/** @param {string} codigo */
export async function deleteRefCliente(codigo) {
  const pool = getPool();
  await pool.query('DELETE FROM ref_clientes WHERE codigo = $1', [codigo]);
}

export async function listRefTelefones(clienteCodigo) {
  const pool = getPool();
  const params = clienteCodigo ? [clienteCodigo] : [];
  const where = clienteCodigo ? 'WHERE cliente_codigo = $1' : '';
  const { rows } = await pool.query(
    `SELECT id, cliente_codigo, telefone_digits, tipo, coluna_origem
     FROM ref_cliente_telefones ${where} ORDER BY cliente_codigo, id`,
    params
  );
  return rows.map((r) => ({
    id: Number(r.id),
    clienteCodigo: r.cliente_codigo,
    telefone: r.telefone_digits,
    tipo: r.tipo,
    colunaOrigem: r.coluna_origem
  }));
}

/** @param {object} body */
export async function createRefTelefone(body) {
  const clienteCodigo = String(body.clienteCodigo || '').trim();
  const telefone = normalizePhoneDigits(body.telefone);
  if (!clienteCodigo || !telefone) throw Object.assign(new Error('clienteCodigo e telefone obrigatorios'), { statusCode: 400 });
  const pool = getPool();
  await pool.query(
    `INSERT INTO ref_clientes (codigo, razao_social) VALUES ($1, $2) ON CONFLICT (codigo) DO NOTHING`,
    [clienteCodigo, body.razaoSocial || clienteCodigo]
  );
  const { rows } = await pool.query(
    `INSERT INTO ref_cliente_telefones (cliente_codigo, telefone_digits, tipo, coluna_origem)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [clienteCodigo, telefone, body.tipo || 'contato', body.colunaOrigem || 'admin']
  );
  return { id: Number(rows[0].id), clienteCodigo, telefone, tipo: body.tipo || 'contato' };
}

/** @param {number} id @param {object} body */
export async function updateRefTelefone(id, body) {
  const telefone = body.telefone != null ? normalizePhoneDigits(body.telefone) : null;
  const pool = getPool();
  const { rows } = await pool.query(
    `UPDATE ref_cliente_telefones SET
       telefone_digits = COALESCE($2, telefone_digits),
       tipo = COALESCE($3, tipo)
     WHERE id = $1 RETURNING id, cliente_codigo, telefone_digits, tipo`,
    [id, telefone, body.tipo || null]
  );
  if (!rows[0]) throw Object.assign(new Error('Telefone nao encontrado'), { statusCode: 404 });
  return { id: Number(rows[0].id), clienteCodigo: rows[0].cliente_codigo, telefone: rows[0].telefone_digits, tipo: rows[0].tipo };
}

/** @param {number} id */
export async function deleteRefTelefone(id) {
  const pool = getPool();
  await pool.query('DELETE FROM ref_cliente_telefones WHERE id = $1', [id]);
}

export async function listClientesEmpenho() {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT id_empenho, cliente_codigo, razao_nome FROM ref_clientes_empenho ORDER BY id_empenho, cliente_codigo`
  );
  return rows.map((r) => ({ idEmpenho: r.id_empenho, clienteCodigo: r.cliente_codigo, razaoNome: r.razao_nome }));
}

/** @param {object} body */
export async function upsertClienteEmpenho(body) {
  const idEmpenho = String(body.idEmpenho || '').trim();
  const clienteCodigo = String(body.clienteCodigo || '').trim();
  if (!idEmpenho || !clienteCodigo) throw Object.assign(new Error('idEmpenho e clienteCodigo obrigatorios'), { statusCode: 400 });
  const pool = getPool();
  await pool.query(
    `INSERT INTO ref_clientes (codigo, razao_social) VALUES ($1, $2) ON CONFLICT (codigo) DO NOTHING`,
    [clienteCodigo, body.razaoNome || clienteCodigo]
  );
  await pool.query(
    `INSERT INTO ref_clientes_empenho (id_empenho, cliente_codigo, razao_nome)
     VALUES ($1, $2, $3)
     ON CONFLICT (id_empenho, cliente_codigo) DO UPDATE SET razao_nome = EXCLUDED.razao_nome`,
    [idEmpenho, clienteCodigo, body.razaoNome || '']
  );
  await pool.query(
    `UPDATE clients SET empenho_id = $1, empenho_label = $2 WHERE ref_codigo = $3`,
    [idEmpenho, `Empenho ${idEmpenho}`, clienteCodigo]
  );
  invalidateAllBuyerCaches();
  return { idEmpenho, clienteCodigo, razaoNome: body.razaoNome || '' };
}

/** @param {string} idEmpenho @param {string} clienteCodigo */
export async function deleteClienteEmpenho(idEmpenho, clienteCodigo) {
  const pool = getPool();
  await pool.query('DELETE FROM ref_clientes_empenho WHERE id_empenho = $1 AND cliente_codigo = $2', [
    idEmpenho,
    clienteCodigo
  ]);
  invalidateAllBuyerCaches();
}

export async function listProdutosEmpenho(idEmpenho) {
  const pool = getPool();
  const params = idEmpenho ? [idEmpenho] : [];
  const where = idEmpenho ? 'WHERE id_empenho = $1' : '';
  const { rows } = await pool.query(
    `SELECT id_empenho, codigo_produto, descricao, nome_produto, valor, un_medida, valor_kg, valor_pacote, unidade_pacote, peso_pacote_kg, corte, espessura
     FROM ref_produtos_empenho ${where} ORDER BY id_empenho, descricao`,
    params
  );
  return rows.map((r) => {
    const descricao = r.descricao != null ? String(r.descricao).trim() : '';
    const nomeProduto =
      r.nome_produto != null && String(r.nome_produto).trim() !== '' ? String(r.nome_produto).trim() : '';
    return {
    idEmpenho: r.id_empenho,
    codigoProduto: r.codigo_produto,
    descricao,
    /** @deprecated alias — frontends antigos liam `produto` antes da migração 021 */
    produto: descricao,
    nomeProduto,
    valor: Number(r.valor),
    unMedida: r.un_medida,
    valorKg: r.valor_kg != null ? Number(r.valor_kg) : '',
    valorPacote: r.valor_pacote != null ? Number(r.valor_pacote) : '',
    unidadePacote: r.unidade_pacote || 'CX',
    pesoPacoteKg: r.peso_pacote_kg != null ? Number(r.peso_pacote_kg) : '',
    corte: r.corte || '',
    espessura: r.espessura || ''
  };
  });
}

/** @param {object} body */
export async function upsertProdutoEmpenho(body) {
  const idEmpenho = String(body.idEmpenho || '').trim();
  const codigoProduto = String(body.codigoProduto || '').trim();
  if (!idEmpenho || !codigoProduto) {
    throw Object.assign(new Error('idEmpenho e codigoProduto obrigatorios'), { statusCode: 400 });
  }

  const valorKg = body.valorKg !== '' && body.valorKg != null ? Number(body.valorKg) : null;
  const valorPacote = body.valorPacote !== '' && body.valorPacote != null ? Number(body.valorPacote) : null;
  const legacyValor = Number(body.valor);
  const hasKg = valorKg != null && Number.isFinite(valorKg);
  const hasPack = valorPacote != null && Number.isFinite(valorPacote);
  const hasLegacy = Number.isFinite(legacyValor);

  if (!hasKg && !hasPack && !hasLegacy) {
    throw Object.assign(new Error('Informe preco por kg e/ou por pacote'), { statusCode: 400 });
  }

  const unidadePacote = String(body.unidadePacote || body.unMedida || 'CX').trim() || 'CX';
  const pesoPacoteKg = body.pesoPacoteKg !== '' && body.pesoPacoteKg != null ? Number(body.pesoPacoteKg) : null;
  const descricao =
    body.descricao != null
      ? String(body.descricao).trim()
      : body.produto != null
        ? String(body.produto).trim()
        : '';
  const nomeProduto = body.nomeProduto != null ? String(body.nomeProduto).trim() : '';
  const corte = body.corte != null ? String(body.corte).trim() : '';
  const espessura = body.espessura != null ? String(body.espessura).trim() : '';
  const valor = hasKg ? valorKg : hasPack ? valorPacote : legacyValor;
  const unMedida = hasKg && hasPack ? 'KG' : hasPack ? unidadePacote.toUpperCase() : 'KG';

  const pool = getPool();
  await pool.query(
    `INSERT INTO ref_produtos_empenho (id_empenho, codigo_produto, descricao, nome_produto, valor, un_medida, valor_kg, valor_pacote, unidade_pacote, peso_pacote_kg, corte, espessura)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     ON CONFLICT (id_empenho, codigo_produto) DO UPDATE SET
       descricao = COALESCE(NULLIF(EXCLUDED.descricao, ''), ref_produtos_empenho.descricao),
       nome_produto = COALESCE(NULLIF(EXCLUDED.nome_produto, ''), ref_produtos_empenho.nome_produto),
       corte = COALESCE(NULLIF(EXCLUDED.corte, ''), ref_produtos_empenho.corte),
       espessura = COALESCE(NULLIF(EXCLUDED.espessura, ''), ref_produtos_empenho.espessura),
       valor = EXCLUDED.valor,
       un_medida = EXCLUDED.un_medida,
       valor_kg = EXCLUDED.valor_kg,
       valor_pacote = EXCLUDED.valor_pacote,
       unidade_pacote = EXCLUDED.unidade_pacote,
       peso_pacote_kg = EXCLUDED.peso_pacote_kg`,
    [
      idEmpenho,
      codigoProduto,
      descricao,
      nomeProduto,
      valor,
      unMedida,
      hasKg ? valorKg : null,
      hasPack ? valorPacote : null,
      unidadePacote,
      pesoPacoteKg,
      corte || null,
      espessura || null
    ]
  );
  invalidateAllBuyerCaches();
  return {
    idEmpenho,
    codigoProduto,
    descricao,
    produto: descricao,
    nomeProduto,
    valor,
    unMedida,
    valorKg: hasKg ? valorKg : '',
    valorPacote: hasPack ? valorPacote : '',
    unidadePacote,
    pesoPacoteKg: pesoPacoteKg != null && Number.isFinite(pesoPacoteKg) ? pesoPacoteKg : '',
    corte,
    espessura
  };
}

/** @param {string} idEmpenho @param {string} codigoProduto */
export async function deleteProdutoEmpenho(idEmpenho, codigoProduto) {
  const pool = getPool();
  await pool.query('DELETE FROM ref_produtos_empenho WHERE id_empenho = $1 AND codigo_produto = $2', [
    idEmpenho,
    codigoProduto
  ]);
  invalidateAllBuyerCaches();
}

// --- Bulk (uma requisição = muitas linhas, estilo Excel) ---

/**
 * @param {object[]} items
 */
export async function bulkUpsertRefClientes(items) {
  const pool = getPool();
  const client = await pool.connect();
  /** @type {object[]} */
  const saved = [];
  try {
    await client.query('BEGIN');
    for (const body of items) {
      const codigo = String(body.codigo || '').trim();
      if (!codigo) continue;
      await upsertLojaAdmin(body, { pgClient: client, skipCache: true });
      saved.push(body);
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
  for (const body of saved) {
    await finalizeLojaAdminSideEffects(body);
  }
  invalidateAllBuyerCaches();
  return listRefClientes();
}

/** @param {string[]} codigos */
export async function bulkDeleteRefClientes(codigos) {
  if (!codigos.length) return listRefClientes();
  const pool = getPool();
  await pool.query('DELETE FROM ref_clientes WHERE codigo = ANY($1::text[])', [codigos]);
  return listRefClientes();
}

/**
 * @param {object[]} items
 */
export async function bulkUpsertDeliveryDays(items) {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const body of items) {
      await upsertDeliveryDays(body);
    }
    await client.query('COMMIT');
    return listAllDeliveryDays();
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

/** @param {string[]} clienteCodigos */
export async function bulkDeleteDeliveryDays(clienteCodigos) {
  if (!clienteCodigos.length) return listAllDeliveryDays();
  const pool = getPool();
  await pool.query('DELETE FROM ref_dias_entrega WHERE cliente_codigo = ANY($1::text[])', [clienteCodigos]);
  return listAllDeliveryDays();
}

/**
 * @param {object[]} items
 */
export async function bulkUpsertTelefones(items) {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const body of items) {
      if (body.id) {
        await updateRefTelefone(Number(body.id), body);
      } else {
        await createRefTelefone(body);
      }
    }
    await client.query('COMMIT');
    return listRefTelefones();
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

/** @param {number[]} ids */
export async function bulkDeleteTelefones(ids) {
  if (!ids.length) return listRefTelefones();
  const pool = getPool();
  await pool.query('DELETE FROM ref_cliente_telefones WHERE id = ANY($1::int[])', [ids]);
  return listRefTelefones();
}

/**
 * @param {object[]} items
 */
export async function bulkUpsertClientesEmpenho(items) {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const body of items) {
      await upsertClienteEmpenho(body);
    }
    await client.query('COMMIT');
    invalidateAllBuyerCaches();
    return listClientesEmpenho();
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

/**
 * @param {{ idEmpenho: string, clienteCodigo: string }[]} pairs
 */
export async function bulkDeleteClientesEmpenho(pairs) {
  if (!pairs.length) return listClientesEmpenho();
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const p of pairs) {
      await deleteClienteEmpenho(p.idEmpenho, p.clienteCodigo);
    }
    await client.query('COMMIT');
    invalidateAllBuyerCaches();
    return listClientesEmpenho();
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

/**
 * @param {object[]} items
 */
export async function bulkUpsertProdutosEmpenho(items) {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const body of items) {
      await upsertProdutoEmpenho(body);
    }
    await client.query('COMMIT');
    invalidateAllBuyerCaches();
    return listProdutosEmpenho();
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

/**
 * @param {{ idEmpenho: string, codigoProduto: string }[]} pairs
 */
export async function bulkDeleteProdutosEmpenho(pairs) {
  if (!pairs.length) return listProdutosEmpenho();
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const p of pairs) {
      await deleteProdutoEmpenho(p.idEmpenho, p.codigoProduto);
    }
    await client.query('COMMIT');
    invalidateAllBuyerCaches();
    return listProdutosEmpenho();
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

/**
 * Copia todos os produtos de um empenho para outro (ação em massa).
 * @param {string} fromEmpenho
 * @param {string} toEmpenho
 */
export async function copyProdutosEmpenho(fromEmpenho, toEmpenho) {
  const from = String(fromEmpenho || '').trim();
  const to = String(toEmpenho || '').trim();
  if (!from || !to) throw Object.assign(new Error('fromEmpenho e toEmpenho obrigatorios'), { statusCode: 400 });
  const pool = getPool();
  const res = await pool.query(
    `INSERT INTO ref_produtos_empenho (id_empenho, codigo_produto, descricao, nome_produto, valor, un_medida, valor_kg, valor_pacote, unidade_pacote, peso_pacote_kg, corte, espessura)
     SELECT $2, codigo_produto, descricao, nome_produto, valor, un_medida, valor_kg, valor_pacote, unidade_pacote, peso_pacote_kg, corte, espessura
     FROM ref_produtos_empenho WHERE id_empenho = $1
     ON CONFLICT (id_empenho, codigo_produto) DO UPDATE SET
       descricao = EXCLUDED.descricao,
       nome_produto = EXCLUDED.nome_produto,
       valor = EXCLUDED.valor,
       un_medida = EXCLUDED.un_medida,
       valor_kg = EXCLUDED.valor_kg,
       valor_pacote = EXCLUDED.valor_pacote,
       unidade_pacote = EXCLUDED.unidade_pacote,
       peso_pacote_kg = EXCLUDED.peso_pacote_kg,
       corte = EXCLUDED.corte,
       espessura = EXCLUDED.espessura`,
    [from, to]
  );
  invalidateAllBuyerCaches();
  return { copied: res.rowCount ?? 0, items: await listProdutosEmpenho(to) };
}

/**
 * Reimporta CSVs do diretório de referência.
 * @param {string} [refDir]
 */
export async function importFromCsvDir(refDir = process.env.REFERENCE_DIR || DEFAULT_REF_DIR) {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('TRUNCATE ref_cliente_telefones, ref_clientes, ref_clientes_empenho, ref_produtos_empenho, ref_dias_entrega CASCADE');

    const clientesRows = readCsv(refDir, CSV_FILES.clientes);
    const codigos = new Set();

    for (const row of clientesRows) {
      const codigo = row['Código'] || row['Codigo'];
      if (!codigo) continue;
      codigos.add(codigo);
      await client.query(
        `INSERT INTO ref_clientes (codigo, data_atualizacao, razao_social, fantasia, identificacao, pedido_minimo)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (codigo) DO NOTHING`,
        [
          codigo,
          parseDateBr(row['Data']),
          row['Cliente'] || '',
          row['Fantasia'] || '',
          row['Identificação'] || row['Identificacao'] || '',
          row['pedido minimo'] || ''
        ]
      );
      for (const col of PHONE_COLUMNS) {
        const phone = normalizePhoneDigits(row[col.key]);
        if (!phone) continue;
        await client.query(
          `INSERT INTO ref_cliente_telefones (cliente_codigo, telefone_digits, tipo, coluna_origem)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT DO NOTHING`,
          [codigo, phone, col.tipo, col.key]
        );
      }
    }

    for (const row of readCsv(refDir, CSV_FILES.clientesEmpenho)) {
      const clienteCodigo = row['ID_CLIENTE'];
      const idEmpenho = row['ID_EMPENHO'];
      if (!clienteCodigo || !idEmpenho) continue;
      if (!codigos.has(clienteCodigo)) {
        await client.query(`INSERT INTO ref_clientes (codigo, razao_social) VALUES ($1, $2) ON CONFLICT (codigo) DO NOTHING`, [
          clienteCodigo,
          row['RAZAO_NOME'] || ''
        ]);
        codigos.add(clienteCodigo);
      }
      await client.query(
        `INSERT INTO ref_clientes_empenho (id_empenho, cliente_codigo, razao_nome)
         VALUES ($1, $2, $3)
         ON CONFLICT (id_empenho, cliente_codigo) DO NOTHING`,
        [idEmpenho, clienteCodigo, row['RAZAO_NOME'] || '']
      );
    }

    for (const row of readCsv(refDir, CSV_FILES.produtosEmpenho)) {
      const valor = parseValor(row['VALOR']);
      if (valor == null) continue;
      const un = String(row['UN_MEDIDA'] || 'KG').toUpperCase();
      const vKg = un === 'KG' ? valor : null;
      const vPack = un !== 'KG' ? valor : null;
      const unPac = un !== 'KG' ? row['UN_MEDIDA'] || 'CX' : 'CX';
      const descricao = row['DESCRICAO'] || row['PRODUTO'] || '';
      const nomeProduto = row['NOME_PRODUTO'] || row['PRODUTO_RESUMIDO'] || '';
      await client.query(
        `INSERT INTO ref_produtos_empenho (id_empenho, codigo_produto, descricao, nome_produto, valor, un_medida, valor_kg, valor_pacote, unidade_pacote)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (id_empenho, codigo_produto) DO NOTHING`,
        [row['ID_EMPENHO'], row['CODIGO_PRODUTO'], descricao, nomeProduto, valor, un, vKg, vPack, unPac]
      );
    }

    for (const row of readCsv(refDir, CSV_FILES.diasEntrega)) {
      const codigo = row['CLIENTE'];
      if (!codigo) continue;
      if (!codigos.has(codigo)) {
        await client.query(`INSERT INTO ref_clientes (codigo, razao_social) VALUES ($1, '') ON CONFLICT (codigo) DO NOTHING`, [codigo]);
        codigos.add(codigo);
      }
      const extra = Object.entries(row)
        .filter(([k, v]) => v && !['CLIENTE', 'segunda', 'terça', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'].includes(k))
        .map(([, v]) => v)
        .join(' | ');
      await client.query(
        `INSERT INTO ref_dias_entrega (cliente_codigo, segunda, terca, quarta, quinta, sexta, sabado, observacao)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (cliente_codigo) DO NOTHING`,
        [
          codigo,
          flag(row['segunda']),
          flag(row['terça'] || row['terca']),
          flag(row['quarta']),
          flag(row['quinta']),
          flag(row['sexta']),
          flag(row['sabado']),
          extra
        ]
      );
    }

    await client.query('COMMIT');
    invalidateAllBuyerCaches();
    const { rows } = await pool.query(`
      SELECT
        (SELECT count(*)::int FROM ref_clientes) AS clientes,
        (SELECT count(*)::int FROM ref_cliente_telefones) AS telefones,
        (SELECT count(*)::int FROM ref_clientes_empenho) AS clientes_empenho,
        (SELECT count(*)::int FROM ref_produtos_empenho) AS produtos_empenho,
        (SELECT count(*)::int FROM ref_dias_entrega) AS dias_entrega
    `);
    return rows[0];
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}
