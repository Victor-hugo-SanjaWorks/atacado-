/**
 * Logger mínimo — troque por pino/winston quando for para produção séria.
 * Formato curto: menos I/O no hot path.
 */
const dev = (process.env.NODE_ENV || 'development') !== 'production';

/**
 * @param {string} msg
 * @param {object} [extra]
 */
export function logInfo(msg, extra) {
  if (extra && dev) console.log(`[info] ${msg}`, extra);
  else console.log(`[info] ${msg}`);
}

/**
 * @param {string} msg
 * @param {unknown} [err]
 */
export function logWarn(msg, err) {
  console.warn(`[warn] ${msg}`, err || '');
}

/**
 * @param {string} msg
 * @param {unknown} [err]
 */
export function logError(msg, err) {
  console.error(`[err] ${msg}`, err || '');
}
