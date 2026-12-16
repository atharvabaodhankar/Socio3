// backend/config/sparksPacks.js
// Server-side source of truth for Sparks pack prices.
// Clients only choose a pack; the price charged and the Sparks credited come from here.
// Keep in sync with SPARK_PACKS in frontend/src/components/SparksModal.jsx.

export const SPARK_PACKS = Object.freeze({
  starter: Object.freeze({ id: 'starter', sparks: 100, bonus: 0, priceInr: 49 }),
  popular: Object.freeze({ id: 'popular', sparks: 500, bonus: 50, priceInr: 199 }),
  creator: Object.freeze({ id: 'creator', sparks: 1500, bonus: 200, priceInr: 499 }),
  patron: Object.freeze({ id: 'patron', sparks: 3500, bonus: 500, priceInr: 999 })
});

export const packTotalSparks = (pack) => pack.sparks + pack.bonus;

/**
 * Resolve the pack a client asked for.
 * Prefers an explicit packId; falls back to matching the total Sparks count so
 * older clients that only send sparksCount keep working.
 * Returns null when nothing matches.
 */
export const findSparkPack = ({ packId, sparksCount } = {}) => {
  if (typeof packId === 'string' && Object.prototype.hasOwnProperty.call(SPARK_PACKS, packId)) {
    return SPARK_PACKS[packId];
  }

  const count = parseInt(sparksCount, 10);
  if (!Number.isNaN(count)) {
    return Object.values(SPARK_PACKS).find((pack) => packTotalSparks(pack) === count) || null;
  }

  return null;
};
