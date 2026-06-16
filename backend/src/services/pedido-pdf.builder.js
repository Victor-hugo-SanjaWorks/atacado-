/**
 * Builder de comprovante PDF para pedidos.
 */
import PDFDocument from 'pdfkit';
import { formatDateTimeBr } from '../utils/datetime.util.js';
import { formatDeliveryDateLabel, normalizeDateKey } from '../utils/delivery-date.util.js';
import { formatOrderQty } from '../utils/qty.util.js';

const money = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const DAY_NAMES = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

function formatDeliveryDaysLine(deliveryDays) {
  if (!deliveryDays || typeof deliveryDays !== 'object') return '';
  const active = DAY_NAMES.filter((_, i) => {
    const keys = ['segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
    return deliveryDays[keys[i]];
  });
  if (!active.length) return '';
  let line = `Dias de entrega: ${active.join(', ')}`;
  if (deliveryDays.observacao) line += `. ${deliveryDays.observacao}`;
  return line;
}

/**
 * @param {object} order
 * @param {object} client
 * @returns {Promise<Buffer>}
 */
export function buildPedidoPdfBuffer(order, client) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 44 });
    /** @type {Buffer[]} */
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(18).text('Comprovante de Pedido', { align: 'left' });
    doc.moveDown(0.5);
    doc.fontSize(11).fillColor('#333').text(`Pedido: #${String(order.id || '').slice(-8)}`);
    doc.text(`Data do pedido: ${formatDateTimeBr(order.createdAt)} (horário de Brasília)`);
    const deliveryDateKey = normalizeDateKey(order.deliveryDate);
    if (deliveryDateKey) {
      doc.text(`Entrega prevista: ${formatDeliveryDateLabel(deliveryDateKey)}`);
    }
    doc.text(`Loja: ${client?.fantasia || client?.razaoSocial || '-'}`);
    if (client?.cnpj) doc.text(`CNPJ: ${client.cnpj}`);
    if (client?.refCodigo) doc.text(`Codigo da loja: ${client.refCodigo}`);
    const entrega = formatDeliveryDaysLine(client?.deliveryDays);
    if (entrega) doc.text(entrega);
    doc.moveDown(0.8);

    doc.fontSize(12).fillColor('#111').text('Itens', { underline: true });
    doc.moveDown(0.3);

    for (const item of order.items || []) {
      const unit = item.mode === 'kg' ? 'kg' : item.unitLabel || 'UN';
      const line = `${formatOrderQty(item.qty, item.mode)} ${unit} - ${item.name}`;
      doc.fontSize(11).fillColor('#222').text(line);
      doc.fontSize(10).fillColor('#666').text(`Subtotal: ${money(item.subtotal)}`);
      doc.moveDown(0.25);
    }

    doc.moveDown(0.5);
    doc.fontSize(11).fillColor('#111').text(`Total: ${money(order.total)}`);
    doc.moveDown(0.5);
    doc.fontSize(11).fillColor('#111').text('Observacao:');
    doc.fontSize(10).fillColor('#444').text(order.observation || 'Sem observacoes', { width: 500 });
    doc.moveDown(1);
    doc.fontSize(9).fillColor('#666').text('Documento gerado automaticamente pelo Atacado App.');
    doc.end();
  });
}
