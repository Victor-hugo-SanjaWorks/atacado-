import { normalizeDateKey } from './shared/delivery-date.util.mjs';

console.log(normalizeDateKey("Tue Jun 16"));
console.log(normalizeDateKey("Tue Jun 16 2026 00:00:00 GMT-0300"));
