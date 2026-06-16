/**
 * Persistência temporária de exportações (link público + base64 para integrações HTTP).
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getPool } from '../db/pool.js';
import {
  buildPedidoExportBuffer,
  buildPedidoExportMatrix,
  stripInternalRowsForBuyer
} from './pedido-export.builder.js';
import { matrixToCsv } from '../utils/spreadsheet-matrix.util.js';
import { logInfo } from '../utils/logger.util.js';

const DEFAULT_TTL_DAYS = Number(process.env.EXPORT_TTL_DAYS || 7);
const EXPORT_DIR = process.env.EXPORT_DIR || '/tmp/atacado-exports';
const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL || process.env.FRONTEND_ORIGIN || 'http://localhost:5173').replace(
  /\/$/,
  ''
);

/**
 * @returns {Promise<string>}
 */
async function ensureExportDir() {
  await fs.mkdir(EXPORT_DIR, { recursive: true });
  return EXPORT_DIR;
}

/**
 * @param {string} orderId
 * @param {object} order
 * @param {object} client
 * @param {'csv'|'xlsx'|'pdf'} [format]
 * @param {{ buyerFacing?: boolean }} [options]
 */
export async function createOrderExportArtifact(orderId, order, client, format = 'xlsx', options = {}) {
  const buyerFacing = Boolean(options.buyerFacing);
  const hideContract = buyerFacing;
  let matrix = [];
  if (format !== 'pdf') {
    matrix = await buildPedidoExportMatrix({ order, client, hideContract });
    if (buyerFacing) matrix = stripInternalRowsForBuyer(matrix);
  }
  const { buffer, mimeType, ext } = await buildPedidoExportBuffer({ order, client, hideContract }, format);
  const token = crypto.randomBytes(24).toString('hex');
  const dir = await ensureExportDir();
  const fileName = buyerFacing
    ? `pedido_${String(orderId).slice(0, 8)}.${ext}`
    : `pedido_${String(client?.empenhoId || 'emp').replace(/[^\w-]/g, '_')}_${String(orderId).slice(0, 8)}.${ext}`;
  const storagePath = path.join(dir, `${token}_${fileName}`);

  await fs.writeFile(storagePath, buffer);

  const ttlMs = DEFAULT_TTL_DAYS * 24 * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttlMs);

  const pool = getPool();
  const { rows } = await pool.query(
    `INSERT INTO order_exports (order_id, access_token, file_name, mime_type, storage_path, file_size, expires_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     RETURNING id, access_token, file_name, mime_type, expires_at, created_at`,
    [orderId, token, fileName, mimeType, storagePath, buffer.length, expiresAt]
  );

  const row = rows[0];
  const publicUrl = `${PUBLIC_BASE_URL}/api/v1/exports/public/${row.access_token}`;

  const payload = {
    exportId: row.id,
    accessToken: row.access_token,
    fileName: row.file_name,
    mimeType: row.mime_type,
    expiresAt: row.expires_at,
    base64: buffer.toString('base64'),
    sizeBytes: buffer.length
  };

  if (buyerFacing) {
    return payload;
  }

  return {
    ...payload,
    publicUrl,
    matrix,
    csvPreview: matrix.length ? matrixToCsv(matrix) : ''
  };
}

/**
 * @param {string} token
 */
export async function getExportByToken(token) {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT id, order_id, access_token, file_name, mime_type, storage_path, file_size, expires_at
     FROM order_exports WHERE access_token = $1 LIMIT 1`,
    [token]
  );
  const row = rows[0];
  if (!row) return null;
  if (new Date(row.expires_at) < new Date()) {
    await deleteExportRow(row);
    return null;
  }
  return row;
}

/**
 * @param {object} row
 */
export async function readExportFile(row) {
  return fs.readFile(row.storage_path);
}

/**
 * @param {object} row
 */
async function deleteExportRow(row) {
  const pool = getPool();
  await pool.query('DELETE FROM order_exports WHERE id = $1', [row.id]);
  try {
    await fs.unlink(row.storage_path);
  } catch {
    /* arquivo já removido */
  }
}

/**
 * Remove exportações expiradas (arquivo + registro).
 */
export async function cleanupExpiredExports() {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT id, storage_path FROM order_exports WHERE expires_at < now()`
  );
  for (const row of rows) {
    await deleteExportRow(row);
  }
  if (rows.length > 0) {
    logInfo(`Exportações expiradas removidas: ${rows.length}`);
  }
}
