/**
 * Repositório de clientes (sessão comprador ligada a empenho / ref_codigo).
 */
import { getPool } from '../db/pool.js';

/**
 * @param {object} row
 * @param {object|null} [extras]
 */
export function mapClientToDto(row, extras = null) {
  return {
    id: row.id,
    cnpj: row.cnpj_digits,
    razaoSocial: row.razao_social,
    empenhoId: row.empenho_id,
    empenhoLabel: row.empenho_label,
    refCodigo: row.ref_codigo || null,
    fantasia: extras?.fantasia || null,
    pedidoMinimo: extras?.pedido_minimo || null,
    email: extras?.email || null,
    deliveryDays: extras?.deliveryDays || null
  };
}

/**
 * @param {string} id uuid
 */
export async function findActiveClientById(id) {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT id, cnpj_digits, razao_social, empenho_id, empenho_label, ref_codigo
     FROM clients WHERE id = $1 AND active = true LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

/**
 * @param {string} id uuid
 */
export async function findActiveClientWithRefMeta(id) {
  const row = await findActiveClientById(id);
  if (!row) return null;
  if (!row.ref_codigo) return { row, refMeta: null };

  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT codigo, fantasia, razao_social, pedido_minimo, email FROM ref_clientes WHERE codigo = $1`,
    [row.ref_codigo]
  );
  return { row, refMeta: rows[0] || null };
}
