/**
 * Chave estável para detectar mudança de CNPJ / dias de entrega (evita re-render à toa).
 * @param {object|null|undefined} p
 */
export function storeProfileKey(p) {
  if (!p) return '';
  const d = p.deliveryDays || {};
  return [
    p.cnpj || '',
    p.fantasia || '',
    p.razaoSocial || '',
    p.refCodigo || '',
    d.segunda ? 1 : 0,
    d.terca ? 1 : 0,
    d.quarta ? 1 : 0,
    d.quinta ? 1 : 0,
    d.sexta ? 1 : 0,
    d.sabado ? 1 : 0,
    d.observacao || ''
  ].join('|');
}

/**
 * @param {object|null|undefined} prev
 * @param {object} profile
 */
export function mergeStoreProfileIntoClient(prev, profile) {
  if (!prev || !profile) return prev;
  const next = {
    ...prev,
    cnpj: profile.cnpj ?? prev.cnpj,
    fantasia: profile.fantasia ?? prev.fantasia,
    razaoSocial: profile.razaoSocial ?? prev.razaoSocial,
    refCodigo: profile.refCodigo ?? prev.refCodigo,
    deliveryDays: profile.deliveryDays ?? prev.deliveryDays
  };
  return storeProfileKey(prev) === storeProfileKey(next) ? prev : next;
}
