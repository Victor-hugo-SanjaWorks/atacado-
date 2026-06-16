/**
 * Re-export do util compartilhado (mesma regra no front via src/utils).
 */
export {
  APP_TIMEZONE,
  toDateKeySp,
  weekdayIndexFromDateKey,
  hasAnyDeliveryDay,
  isValidDeliveryDate,
  formatDeliveryDateLabel,
  listUpcomingDeliveryDates,
  normalizeDateKey
} from '../../shared/delivery-date.util.mjs';
