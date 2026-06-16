/**
 * Anexos de pedidos (trocas) — armazenamento em disco + metadados no Postgres.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { getPool } from '../db/pool.js';

const LARGE_FILE_BYTES = 5 * 1024 * 1024;

function uploadsRoot() {
  return process.env.ORDER_UPLOADS_DIR || path.join(process.cwd(), 'data', 'order-uploads');
}

/**
 * @param {string} name
 */
function safeFileName(name) {
  const base = String(name || 'anexo')
    .replace(/[/\\?%*:|"<>]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 120);
  return base || 'anexo';
}

/**
 * @param {string} raw
 */
function decodeBase64Payload(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  const comma = s.indexOf(',');
  const payload = comma >= 0 && s.startsWith('data:') ? s.slice(comma + 1) : s;
  try {
    return Buffer.from(payload, 'base64');
  } catch {
    return null;
  }
}

/**
 * @param {string} orderId
 * @param {object[]} attachments
 * @returns {Promise<{ items: object[], warnings: string[] }>}
 */
export async function saveOrderAttachments(orderId, attachments) {
  const id = String(orderId || '').trim();
  if (!id || !Array.isArray(attachments) || attachments.length === 0) {
    return { items: [], warnings: [] };
  }

  const root = uploadsRoot();
  const orderDir = path.join(root, id);
  await fs.mkdir(orderDir, { recursive: true });

  const pool = getPool();
  const items = [];
  const warnings = [];

  for (const raw of attachments.slice(0, 20)) {
    const fileName = safeFileName(raw?.fileName || raw?.name || 'anexo');
    const mimeType = String(raw?.mimeType || raw?.type || 'application/octet-stream').slice(0, 120);
    const sizeBytes = Number(raw?.sizeBytes || raw?.size || 0) || 0;
    const buf = decodeBase64Payload(raw?.dataBase64 || raw?.data);
    if (!buf || buf.length === 0) {
      throw Object.assign(new Error(`Anexo inválido: ${fileName}`), { statusCode: 400 });
    }

    const actualSize = buf.length;
    if (sizeBytes > 0 && Math.abs(actualSize - sizeBytes) > 1024) {
      warnings.push(`${fileName}: tamanho informado difere do arquivo enviado.`);
    }
    if (actualSize >= LARGE_FILE_BYTES) {
      const mb = (actualSize / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
      warnings.push(`${fileName}: arquivo grande (${mb} MB). O envio pode demorar.`);
    }

    const attachmentId = randomUUID();
    const diskName = `${attachmentId}-${fileName}`;
    const storagePath = path.join(orderDir, diskName);
    await fs.writeFile(storagePath, buf);

    const { rows } = await pool.query(
      `INSERT INTO order_attachments (id, order_id, file_name, mime_type, size_bytes, storage_path)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, order_id, file_name, mime_type, size_bytes, created_at`,
      [attachmentId, id, fileName, mimeType, actualSize, storagePath]
    );
    const row = rows[0];
    items.push({
      id: row.id,
      orderId: row.order_id,
      fileName: row.file_name,
      mimeType: row.mime_type,
      sizeBytes: Number(row.size_bytes),
      createdAt: row.created_at
    });
  }

  return { items, warnings };
}

/**
 * @param {string} orderId
 */
export async function listAttachmentsByOrderId(orderId) {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT id, order_id, file_name, mime_type, size_bytes, created_at
     FROM order_attachments WHERE order_id = $1 ORDER BY created_at, file_name`,
    [orderId]
  );
  return rows.map((r) => ({
    id: r.id,
    orderId: r.order_id,
    fileName: r.file_name,
    mimeType: r.mime_type,
    sizeBytes: Number(r.size_bytes),
    createdAt: r.created_at
  }));
}

/**
 * @param {string} attachmentId
 */
export async function getAttachmentById(attachmentId) {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT id, order_id, file_name, mime_type, size_bytes, storage_path, created_at
     FROM order_attachments WHERE id = $1 LIMIT 1`,
    [attachmentId]
  );
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    orderId: r.order_id,
    fileName: r.file_name,
    mimeType: r.mime_type,
    sizeBytes: Number(r.size_bytes),
    storagePath: r.storage_path,
    createdAt: r.created_at
  };
}

/**
 * @param {string} attachmentId
 */
export async function readAttachmentBuffer(attachmentId) {
  const meta = await getAttachmentById(attachmentId);
  if (!meta) return null;
  try {
    const buf = await fs.readFile(meta.storagePath);
    return { meta, buf };
  } catch {
    return null;
  }
}

/** @param {string} orderId */
export async function deleteOrderUploadDir(orderId) {
  const id = String(orderId || '').trim();
  if (!id) return;
  const dir = path.join(uploadsRoot(), id);
  try {
    await fs.rm(dir, { recursive: true, force: true });
  } catch {
    /* já removido ou inexistente */
  }
}
