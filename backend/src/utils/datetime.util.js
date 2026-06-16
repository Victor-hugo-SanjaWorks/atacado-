/** Fuso oficial do atacado (pedidos, e-mails, PDF). */
export const APP_TIMEZONE = 'America/Sao_Paulo';

const dateTimeFmt = new Intl.DateTimeFormat('pt-BR', {
  timeZone: APP_TIMEZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false
});

/**
 * @param {string|Date|number|null|undefined} value
 */
export function formatDateTimeBr(value) {
  if (value == null || value === '') return '-';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return dateTimeFmt.format(d);
}
