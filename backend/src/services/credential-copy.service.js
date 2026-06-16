/**
 * Cópia de credenciais da loja pelo admin + log de auditoria.
 */
import { getPool } from '../db/pool.js';
import * as refRepo from './reference.service.js';
import { decryptPasswordForCopy } from '../utils/credential-vault.util.js';
import { normalizeEmail } from '../utils/email.util.js';
import { coercePhoneDigits, normalizePhoneDigits } from '../utils/phone.util.js';
import { cnpjForBuyerDisplay, formatCnpjDisplay } from '../utils/cnpj.util.js';
import {
  listStoreUsersForAdminByRefCodigo,
  resolveStoreUserLogin,
  storeUserRoleLabel
} from './store-user.service.js';
import {
  buildAtendenteLoginHint,
  buildComoEntrarBlock,
  buildGerenteLoginHint
} from '../utils/buyer-login-hint.util.js';

const PLACEHOLDER_EMAIL = /^loja_\d+@atacado\.local$/i;
const APP_LOGIN_URL = process.env.PUBLIC_BASE_URL || 'https://at-jeronimo.app.sanjaworks.com/';

/**
 * @param {object} loja ref_clientes row shape
 */
export function resolveLoginFields(loja) {
  const emailRaw = normalizeEmail(loja?.email);
  const email = emailRaw && !PLACEHOLDER_EMAIL.test(emailRaw) ? emailRaw : '';
  const phoneDigits = coercePhoneDigits(loja?.telefone);
  const telefone = phoneDigits.length >= 10 ? phoneDigits : '';
  const cnpjDisplay = cnpjForBuyerDisplay(loja?.cnpj_digits || loja?.cnpj, loja?.codigo);
  const cnpj = cnpjDisplay ? formatCnpjDisplay(cnpjDisplay) : '';
  const hasIdentifier = Boolean(cnpj);
  return { email, telefone, cnpj, hasIdentifier, missingContact: !hasIdentifier };
}

/**
 * @param {{ senha?: string, senhaNote?: string, email?: string, telefone?: string, cnpj?: string, codigo?: string }} opts
 */
export function buildCredentialsText({
  senha = '',
  senhaNote = '',
  email = '',
  telefone = '',
  cnpj = '',
  codigo = ''
}) {
  const lines = [`Link:\n${APP_LOGIN_URL.replace(/\/$/, '')}/`, ''];

  if (codigo) lines.push(`Código da loja: ${codigo}`);
  if (cnpj) lines.push(`CNPJ: ${cnpj}`);
  if (email) lines.push(`E-mail: ${email}`);
  if (telefone) lines.push(`Telefone: ${telefone}`);

  if (senha) {
    lines.push(`Senha: ${senha}`);
  } else if (senhaNote) {
    lines.push(senhaNote);
  }

  lines.push('');
  lines.push(
    buildComoEntrarBlock('gerente', {
      codigo,
      cnpj,
      email,
      telefone: String(telefone || '').replace(/\D/g, '')
    })
  );
  lines.push('');

  if (!email) {
    lines.push(
      'E-mail: não cadastrado. O gerente pode cadastrar um e-mail no app após entrar (Fluxo → E-mail para login).'
    );
  }
  if (!cnpj) {
    lines.push('CNPJ: não cadastrado. Cadastre na aba Lojas do painel admin.');
  }
  if (!telefone) {
    lines.push('Telefone: não cadastrado. Cadastre na aba Lojas.');
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * @param {{ sub: string, email?: string }} adminAuth
 * @param {string} refCodigo
 * @param {string} [passwordOverride] senha digitada no modal mas ainda não salva
 */
export async function copyLojaCredentialsForAdmin(adminAuth, refCodigo, passwordOverride = '') {
  const codigo = String(refCodigo || '').trim();
  if (!codigo) {
    throw Object.assign(new Error('Código da loja obrigatório'), { statusCode: 400 });
  }

  const ref = await refRepo.getRefCliente(codigo);
  if (!ref) {
    throw Object.assign(new Error('Loja não encontrada no cadastro'), { statusCode: 404 });
  }

  const { rows: telRows } = await getPool().query(
    `SELECT telefone_digits FROM ref_cliente_telefones
     WHERE cliente_codigo = $1
     ORDER BY CASE WHEN tipo = 'principal' THEN 0 ELSE 1 END, id
     LIMIT 1`,
    [codigo]
  );

  const loja = {
    codigo,
    email: ref.email,
    telefone: telRows[0]?.telefone_digits || '',
    cnpj_digits: ref.cnpj_digits
  };
  const { email, telefone, cnpj } = resolveLoginFields(loja);
  if (!cnpj) {
    throw Object.assign(
      new Error('Cadastre o CNPJ da loja na aba Lojas antes de copiar credenciais do gerente.'),
      { statusCode: 400 }
    );
  }

  await refRepo.ensureClientFromRef(codigo);
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT password_hash, password_copy_enc FROM clients WHERE ref_codigo = $1 AND active = true LIMIT 1`,
    [codigo]
  );
  const client = rows[0];
  const override = String(passwordOverride || '').trim();

  let senha = override;

  if (!senha && client?.password_copy_enc) {
    senha = decryptPasswordForCopy(client.password_copy_enc) || '';
  }

  if (!senha) {
    if (!client?.password_hash) {
      throw Object.assign(
        new Error('Esta loja ainda não tem senha. Defina e salve antes de copiar.'),
        { statusCode: 400 }
      );
    }
    throw Object.assign(
      new Error(
        'Não há senha guardada para copiar. Digite a senha no modal e salve, ou redefina a senha da loja uma vez.'
      ),
      { statusCode: 400 }
    );
  }

  const label =
    String(ref.fantasia || '').trim() || String(ref.razao_social || '').trim() || codigo;
  const text = buildCredentialsText({ senha, email, telefone, cnpj, codigo });

  const { rows: adminRows } = await pool.query('SELECT email FROM admin_users WHERE id = $1', [
    adminAuth.sub
  ]);
  const adminEmail = adminRows[0]?.email || adminAuth.email || 'admin';

  await pool.query(
    `INSERT INTO admin_credential_copy_log (admin_user_id, admin_email, cliente_codigo, loja_label)
     VALUES ($1, $2, $3, $4)`,
    [adminAuth.sub, adminEmail, codigo, label]
  );

  return {
    text,
    logged: true,
    clienteCodigo: codigo,
    adminEmail,
    canCopyPassword: Boolean(senha)
  };
}

/**
 * @param {{
 *   lojaCodigo: string,
 *   lojaLabel: string,
 *   userName: string,
 *   roleLabel: string,
 *   role: string,
 *   email?: string,
 *   telefone?: string,
 *   cnpj?: string,
 *   senha?: string,
 *   senhaNote?: string
 * }} opts
 */
export function buildStoreUserCredentialsText(opts) {
  const lines = [`Link:\n${APP_LOGIN_URL.replace(/\/$/, '')}/`, ''];
  lines.push(`Loja: ${opts.lojaCodigo}${opts.lojaLabel ? ` — ${opts.lojaLabel}` : ''}`);
  lines.push(`Funcionário: ${opts.userName}`);
  lines.push(`Perfil: ${opts.roleLabel}`);
  lines.push('');

  const isGerente = opts.role === 'store_admin';
  if (isGerente && opts.cnpj) lines.push(`CNPJ: ${opts.cnpj}`);
  if (opts.email) lines.push(`E-mail: ${opts.email}`);
  if (opts.telefone) lines.push(`Telefone: ${opts.telefone}`);

  if (opts.senha) {
    lines.push(`Senha: ${opts.senha}`);
  } else if (opts.senhaNote) {
    lines.push(opts.senhaNote);
  }

  lines.push('');

  if (isGerente) {
    lines.push(
      buildComoEntrarBlock('store_admin', {
        codigo: opts.lojaCodigo,
        cnpj: opts.cnpj,
        email: opts.email,
        telefone: String(opts.telefone || '').replace(/\D/g, '')
      })
    );
  } else {
    lines.push(
      buildComoEntrarBlock('store_attendant', {
        email: opts.email,
        telefone: String(opts.telefone || '').replace(/\D/g, '')
      })
    );
  }
  lines.push('');

  if (!opts.email) {
    lines.push(
      'E-mail: não cadastrado para este funcionário. O gerente pode cadastrar no app (Fluxo → E-mail para login).'
    );
  }
  if (isGerente && !opts.cnpj) {
    lines.push('CNPJ: não cadastrado na loja. Cadastre na aba Lojas do painel admin.');
  }
  if (!opts.telefone) {
    lines.push('Telefone: não cadastrado para este funcionário.');
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * @param {string} refCodigo
 */
export async function listLojaAcessoForAdmin(refCodigo) {
  const codigo = String(refCodigo || '').trim();
  if (!codigo) {
    throw Object.assign(new Error('Código da loja obrigatório'), { statusCode: 400 });
  }

  const ref = await refRepo.getRefCliente(codigo);
  if (!ref) {
    throw Object.assign(new Error('Loja não encontrada no cadastro'), { statusCode: 404 });
  }

  const { rows: telRows } = await getPool().query(
    `SELECT telefone_digits FROM ref_cliente_telefones
     WHERE cliente_codigo = $1
     ORDER BY CASE WHEN tipo = 'principal' THEN 0 ELSE 1 END, id
     LIMIT 1`,
    [codigo]
  );

  const lojaFields = resolveLoginFields({
    codigo,
    email: ref.email,
    telefone: telRows[0]?.telefone_digits || '',
    cnpj_digits: ref.cnpj_digits
  });

  const pool = getPool();
  const { rows: vaultRows } = await pool.query(
    `SELECT password_copy_enc FROM clients WHERE ref_codigo = $1 AND active = true LIMIT 1`,
    [codigo]
  );
  const canCopyCredenciais = Boolean(vaultRows[0]?.password_copy_enc);

  const rawFuncionarios = await listStoreUsersForAdminByRefCodigo(codigo);
  const label = String(ref.fantasia || '').trim() || String(ref.razao_social || '').trim() || codigo;

  const gerenteLoginHint = buildGerenteLoginHint({
    codigo,
    cnpj: lojaFields.cnpj,
    email: lojaFields.email,
    telefone: lojaFields.telefone
  });

  const funcionarios = rawFuncionarios.map((user) => ({
    ...user,
    loginHint:
      user.role === 'store_admin'
        ? gerenteLoginHint
        : buildAtendenteLoginHint({ email: user.loginEmail, telefone: user.loginPhone })
  }));

  return {
    loja: {
      codigo,
      label,
      fantasia: ref.fantasia || '',
      razaoSocial: ref.razao_social || '',
      cnpj: lojaFields.cnpj,
      email: lojaFields.email,
      telefone: lojaFields.telefone,
      gerenteLoginHint,
      canCopyCredenciais,
      temSenha: funcionarios.length > 0 || Boolean(lojaFields.hasIdentifier)
    },
    funcionarios,
    hierarchy: [
      { level: 'super_admin', label: 'Você (Super Admin — Atacado)' },
      { level: 'loja', label: `Loja ${codigo} — ${label}` },
      { level: 'gerente', label: 'Gerente (admin da loja)' },
      { level: 'atendente', label: 'Atendentes (compradores)' }
    ]
  };
}

/**
 * @param {{ sub: string, email?: string }} adminAuth
 * @param {string} refCodigo
 * @param {string} userId
 * @param {string} [passwordOverride]
 */
export async function copyStoreUserCredentialsForAdmin(
  adminAuth,
  refCodigo,
  userId,
  passwordOverride = ''
) {
  const codigo = String(refCodigo || '').trim();
  const uid = String(userId || '').trim();
  if (!codigo || !uid) {
    throw Object.assign(new Error('Loja e funcionário obrigatórios'), { statusCode: 400 });
  }

  const ref = await refRepo.getRefCliente(codigo);
  if (!ref) {
    throw Object.assign(new Error('Loja não encontrada no cadastro'), { statusCode: 404 });
  }

  await refRepo.ensureClientFromRef(codigo);
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT su.id, su.role, su.name, su.email, su.phone_digits, su.password_hash, su.password_copy_enc,
            cl.password_copy_enc AS client_password_copy_enc
     FROM store_users su
     JOIN clients cl ON cl.id = su.client_id
     WHERE su.id = $1 AND cl.ref_codigo = $2
     LIMIT 1`,
    [uid, codigo]
  );
  const row = rows[0];
  if (!row) {
    throw Object.assign(new Error('Funcionário não encontrado nesta loja'), { statusCode: 404 });
  }

  const login = resolveStoreUserLogin({
    email: row.email,
    phone: row.phone_digits
  });
  if (!login.hasLogin && row.role !== 'store_admin') {
    throw Object.assign(
      new Error('Este funcionário não tem e-mail nem telefone para login.'),
      { statusCode: 400 }
    );
  }

  const { rows: telRows } = await pool.query(
    `SELECT telefone_digits FROM ref_cliente_telefones WHERE cliente_codigo = $1
     ORDER BY CASE WHEN tipo = 'principal' THEN 0 ELSE 1 END, id LIMIT 1`,
    [codigo]
  );
  const lojaFields = resolveLoginFields({
    codigo,
    email: ref.email,
    telefone: telRows[0]?.telefone_digits || '',
    cnpj_digits: ref.cnpj_digits
  });

  const override = String(passwordOverride || '').trim();
  let senha = override;

  if (!senha && row.password_copy_enc) {
    senha = decryptPasswordForCopy(row.password_copy_enc) || '';
  }
  if (!senha && row.role === 'store_admin' && row.client_password_copy_enc) {
    senha = decryptPasswordForCopy(row.client_password_copy_enc) || '';
  }

  if (!senha) {
    if (!row.password_hash) {
      throw Object.assign(
        new Error('Este funcionário ainda não tem senha. Defina a senha da loja ou peça ao gerente.'),
        { statusCode: 400 }
      );
    }
    throw Object.assign(
      new Error(
        'Não há senha guardada para copiar. Redefina a senha no admin (loja ou funcionário) e salve uma vez.'
      ),
      { statusCode: 400 }
    );
  }

  const lojaLabel = String(ref.fantasia || '').trim() || String(ref.razao_social || '').trim();
  const roleLabel = storeUserRoleLabel(row.role);
  const text = buildStoreUserCredentialsText({
    lojaCodigo: codigo,
    lojaLabel,
    userName: row.name || roleLabel,
    roleLabel,
    role: row.role,
    email: login.email,
    telefone: login.telefone,
    cnpj: row.role === 'store_admin' ? lojaFields.cnpj : '',
    senha
  });

  const { rows: adminRows } = await pool.query('SELECT email FROM admin_users WHERE id = $1', [
    adminAuth.sub
  ]);
  const adminEmail = adminRows[0]?.email || adminAuth.email || 'admin';

  await pool.query(
    `INSERT INTO admin_credential_copy_log (admin_user_id, admin_email, cliente_codigo, loja_label)
     VALUES ($1, $2, $3, $4)`,
    [adminAuth.sub, adminEmail, codigo, `${lojaLabel || codigo} · ${row.name || roleLabel} (${roleLabel})`]
  );

  return {
    text,
    logged: true,
    clienteCodigo: codigo,
    storeUserId: uid,
    adminEmail,
    canCopyPassword: Boolean(senha)
  };
}
