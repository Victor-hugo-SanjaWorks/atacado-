const DAY_LABELS = [
  ['segunda', 'Seg'],
  ['terca', 'Ter'],
  ['quarta', 'Qua'],
  ['quinta', 'Qui'],
  ['sexta', 'Sex'],
  ['sabado', 'Sáb']
];

/**
 * @param {object|null} deliveryDays
 */
export function formatDeliveryDaysShort(deliveryDays) {
  if (!deliveryDays) return '';
  const active = DAY_LABELS.filter(([key]) => deliveryDays[key]).map(([, label]) => label);
  return active.length ? active.join(', ') : 'Sem dias configurados';
}

/**
 * @param {object|null} deliveryDays
 */
export function formatDeliveryDaysLong(deliveryDays) {
  if (!deliveryDays) return '';
  const names = {
    segunda: 'Segunda',
    terca: 'Terça',
    quarta: 'Quarta',
    quinta: 'Quinta',
    sexta: 'Sexta',
    sabado: 'Sábado'
  };
  const active = Object.entries(names)
    .filter(([key]) => deliveryDays[key])
    .map(([, label]) => label);
  const base = active.length ? `Entregas: ${active.join(', ')}` : 'Entregas: consulte a central';
  if (deliveryDays.observacao) return `${base}. ${deliveryDays.observacao}`;
  return base;
}
