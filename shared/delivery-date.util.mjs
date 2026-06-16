/**
 * Próximas datas de entrega conforme dias da semana da loja (America/Sao_Paulo).
 */

export const APP_TIMEZONE = 'America/Sao_Paulo';

const WEEKDAY_KEYS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];

const WEEKDAY_LABELS = {
  domingo: 'Domingo',
  segunda: 'Segunda',
  terca: 'Terça',
  quarta: 'Quarta',
  quinta: 'Quinta',
  sexta: 'Sexta',
  sabado: 'Sábado'
};

/**
 * @param {Date} d
 * @returns {string} YYYY-MM-DD em São Paulo
 */
export function toDateKeySp(d) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(d);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${day}`;
}

/**
 * Normaliza valor de coluna `date` (string YYYY-MM-DD ou Date do node-pg) para YYYY-MM-DD.
 * @param {string|Date|null|undefined} value
 * @returns {string|null}
 */
export function normalizeDateKey(value) {
  if (value == null || value === '') return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    const y = value.getUTCFullYear();
    const m = String(value.getUTCMonth() + 1).padStart(2, '0');
    const d = String(value.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const s = String(value).trim();
  const iso = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  const parsed = new Date(s);
  if (Number.isNaN(parsed.getTime())) return null;
  const y = parsed.getUTCFullYear();
  const m = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const d = String(parsed.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * @param {string} dateKey YYYY-MM-DD
 * @returns {number} 0=domingo … 6=sábado
 */
export function weekdayIndexFromDateKey(dateKey) {
  const [y, m, d] = String(dateKey).split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return utc.getUTCDay();
}

/**
 * @param {object|null} deliveryDays
 * @returns {boolean}
 */
export function hasAnyDeliveryDay(deliveryDays) {
  if (!deliveryDays || typeof deliveryDays !== 'object') return false;
  return WEEKDAY_KEYS.slice(1).some((k) => Boolean(deliveryDays[k]));
}

/**
 * @param {object|null} deliveryDays
 * @param {string} dateKey YYYY-MM-DD
 */
export function isValidDeliveryDate(deliveryDays, dateKey) {
  if (!hasAnyDeliveryDay(deliveryDays)) return true;
  const key = String(dateKey || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const idx = weekdayIndexFromDateKey(key);
  const dayKey = WEEKDAY_KEYS[idx];
  if (dayKey === 'domingo') return false;
  return Boolean(deliveryDays[dayKey]);
}

/**
 * @param {string} dateKey
 */
export function formatDeliveryDateLabel(dateKey) {
  const idx = weekdayIndexFromDateKey(dateKey);
  const dayName = WEEKDAY_LABELS[WEEKDAY_KEYS[idx]] || '';
  const [y, m, d] = dateKey.split('-');
  return `${dayName}, ${d}/${m}/${y}`;
}

/**
 * @param {object|null} deliveryDays
 * @param {Date} [fromDate]
 * @param {{ maxDays?: number, limit?: number }} [opts]
 * @returns {{ date: string, label: string, weekday: string }[]}
 */
export function listUpcomingDeliveryDates(deliveryDays, fromDate = new Date(), opts = {}) {
  const maxDays = opts.maxDays ?? 21;
  const limit = opts.limit ?? 8;
  if (!hasAnyDeliveryDay(deliveryDays)) return [];

  const out = [];
  const seen = new Set();
  const startKey = toDateKeySp(fromDate);
  const [sy, sm, sd] = startKey.split('-').map(Number);
  const cursor = new Date(Date.UTC(sy, sm - 1, sd, 12, 0, 0));

  for (let i = 0; i < maxDays && out.length < limit; i++) {
    const d = new Date(cursor.getTime() + i * 86400000);
    const dateKey = toDateKeySp(d);
    if (seen.has(dateKey)) continue;
    if (!isValidDeliveryDate(deliveryDays, dateKey)) continue;
    seen.add(dateKey);
    const idx = weekdayIndexFromDateKey(dateKey);
    out.push({
      date: dateKey,
      label: formatDeliveryDateLabel(dateKey),
      weekday: WEEKDAY_KEYS[idx]
    });
  }
  return out;
}
