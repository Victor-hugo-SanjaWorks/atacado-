/**
 * Datas para filtros (chave local YYYY-MM-DD, sem UTC shift).
 */

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro'
];

/**
 * @param {Date} d
 * @returns {string}
 */
export function toDateKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * @param {string} key
 * @returns {Date}
 */
export function parseDateKey(key) {
  const [y, m, day] = String(key).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, day);
}

/**
 * @param {string} key
 */
export function formatDateKeyBr(key) {
  if (!key) return '';
  const [y, m, d] = key.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * @param {string|null} from
 * @param {string|null} to
 */
export function describeDateRange(from, to) {
  if (!from && !to) return 'Qualquer data';
  if (from && (!to || to === from)) {
    return `Somente ${formatDateKeyBr(from)} (dia inteiro, inclusive)`;
  }
  if (from && to) {
    const a = from <= to ? from : to;
    const b = from <= to ? to : from;
    return `De ${formatDateKeyBr(a)} até ${formatDateKeyBr(b)} (inclusive)`;
  }
  if (to) return `Até ${formatDateKeyBr(to)} (inclusive)`;
  return 'Qualquer data';
}

/**
 * @param {number} year
 * @param {number} month 0–11
 */
export function buildMonthGrid(year, month) {
  const first = new Date(year, month, 1);
  const startPad = first.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startPad; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(toDateKey(new Date(year, month, d)));
  }
  return cells;
}

export function todayKey() {
  return toDateKey(new Date());
}

/**
 * @param {number} offsetDays negativo = passado
 */
export function addDaysKey(baseKey, offsetDays) {
  const d = parseDateKey(baseKey);
  d.setDate(d.getDate() + offsetDays);
  return toDateKey(d);
}

/**
 * @param {string} key
 * @param {string|null} from
 * @param {string|null} to
 */
export function isKeyInRange(key, from, to) {
  if (!from) return false;
  const end = to || from;
  const a = from <= end ? from : end;
  const b = from <= end ? end : from;
  return key >= a && key <= b;
}

export { WEEKDAYS, MONTHS };
