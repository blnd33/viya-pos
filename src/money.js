import { check } from './errors.js';

/** Iraqi notes in circulation. Every amount in the system is payable with these. */
export const NOTES = [50000, 25000, 10000, 5000, 1000, 500, 250];
export const SMALLEST_NOTE = 250;
const MAX_AMOUNT = 1_000_000_000;

export const isAmount = (v) =>
  Number.isSafeInteger(v) && v > 0 && v <= MAX_AMOUNT && v % SMALLEST_NOTE === 0;

/**
 * Reads a drawer count: either `counts` as `{ note: quantity }`, or `counted`, the total typed as one amount.
 * Returns the clean counts (empty for a typed total) with their total.
 */
export function readCount({ counts, counted }) {
  if (counted !== undefined) {
    check(counts === undefined);
    check(counted === 0 || isAmount(counted), 'invalid_amount');
    return { counts: {}, total: counted };
  }
  check(counts && typeof counts === 'object' && !Array.isArray(counts));
  const clean = {};
  let total = 0;
  for (const [note, qty] of Object.entries(counts)) {
    check(NOTES.includes(Number(note)) && Number.isSafeInteger(qty) && qty >= 0 && qty <= 100_000);
    if (qty) clean[note] = qty;
    total += Number(note) * qty;
  }
  return { counts: clean, total };
}
