/**
 * Notificação de pedido por e-mail (opcional; depende de credenciais SMTP).
 */
import nodemailer from 'nodemailer';
import { formatDateTimeBr } from '../utils/datetime.util.js';
import { formatDeliveryDateLabel, normalizeDateKey } from '../utils/delivery-date.util.js';
import { formatOrderQty } from '../utils/qty.util.js';
import { logInfo, logWarn } from '../utils/logger.util.js';
import { buildPedidoExportBuffer } from './pedido-export.builder.js';

function hasSmtpConfig() {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_PORT &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      process.env.ORDER_NOTIFY_TO
  );
}

function buildTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || 'false') === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

const money = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/**
 * @param {object} order
 * @param {object|null} client
 */
function buildOrderEmail(order, client) {
  const lines = (order.items || [])
    .map(
      (it) =>
        `- ${it.name}: ${formatOrderQty(it.qty, it.mode)} ${it.mode === 'kg' ? 'kg' : it.unitLabel || 'UN'} · ${money(it.subtotal)}`
    )
    .join('\n');
  const loja = client?.fantasia || client?.razaoSocial || order.clientRazaoSocial || '-';
  const cnpj = client?.cnpj || order.clientCnpj || '-';
  const refCodigo = client?.refCodigo || order.refCodigo || '-';
  const subject = `[Pedido ${order.flowMode === 'trocas' ? 'Troca' : 'Compra'}] Loja ${loja} · ${cnpj}`;
  const deliveryDateKey = normalizeDateKey(order.deliveryDate);
  const text = `Novo pedido recebido

Loja: ${loja}
CNPJ: ${cnpj}
Codigo loja: ${refCodigo}
Data: ${formatDateTimeBr(order.createdAt || Date.now())} (horário de Brasília)
${deliveryDateKey ? `Entrega prevista: ${formatDeliveryDateLabel(deliveryDateKey)}\n` : ''}Fluxo: ${order.flowMode}

Itens:
${lines || '- sem itens'}

Observacao:
${order.observation || 'Sem observacoes'}

Anexos:
${(order.attachments?.length || order.attachmentCount) ? `${order.attachments?.length || order.attachmentCount} arquivo(s) — veja no painel admin` : 'Nenhum'}

Total: ${money(order.total)}
`;
  return { subject, text };
}

/**
 * @param {object} order
 * @param {object|null} client
 */
export async function sendOrderNotification(order, client) {
  if (!hasSmtpConfig()) {
    logInfo('Notificação por e-mail desativada (credenciais SMTP não configuradas).');
    return { sent: false, skipped: true };
  }
  try {
    const transporter = buildTransporter();
    const { subject, text } = buildOrderEmail(order, client);
    const from = process.env.ORDER_NOTIFY_FROM || process.env.SMTP_USER;

    // Gerar Excel com os dados do pedido
    let attachments = [];
    try {
      const { buffer, ext } = await buildPedidoExportBuffer(
        { order, client, hideContract: false },
        'xlsx'
      );
      const fileName = `pedido_${String(order.id || 'pedido').replace(/[^\w-]/g, '_')}.${ext}`;
      attachments = [
        {
          filename: fileName,
          content: buffer,
          contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        }
      ];
    } catch (attachError) {
      logWarn('Falha ao gerar Excel para anexo no email', attachError);
      // Continua enviando email sem anexo se houver erro ao gerar Excel
    }

    await transporter.sendMail({
      from,
      to: process.env.ORDER_NOTIFY_TO,
      subject,
      text,
      attachments
    });
    return { sent: true };
  } catch (e) {
    logWarn('Falha ao enviar e-mail de pedido', e);
    return { sent: false, error: true };
  }
}
