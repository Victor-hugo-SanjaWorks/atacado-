/**
 * Mensagens amigáveis para falhas de API / rede.
 */
const ADMIN_HINT = ' Verifique com o administrador do sistema.';

/**
 * @param {unknown} err
 * @param {string} [fallback]
 */
export function formatApiError(err, fallback = 'Não foi possível concluir a operação.') {
  const base = resolveMessage(err, fallback);
  if (base.includes('administrador')) return base;
  return `${base}${ADMIN_HINT}`;
}

/**
 * @param {unknown} err
 * @param {string} fallback
 */
function resolveMessage(err, fallback) {
  if (err instanceof TypeError && /fetch|network|failed/i.test(String(err.message))) {
    return 'Sem conexão com o servidor. Confira sua internet e tente de novo.';
  }
  if (err instanceof Error) {
    if (err.name === 'AbortError') {
      return 'O servidor demorou para responder. Tente novamente em instantes.';
    }
    const msg = String(err.message || '').trim();
    if (msg === 'Failed to fetch' || msg === 'NetworkError when attempting to fetch resource.') {
      return 'Sem conexão com o servidor. Confira sua internet e tente de novo.';
    }
    if (msg === 'Erro na API' || msg === 'Internal Server Error' || msg === 'Bad Request') {
      return 'O servidor apresentou um erro. Tente de novo em alguns minutos.';
    }
    if (msg) return msg;
  }
  return fallback;
}
