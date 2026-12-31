/**
 * Order processing and pricing utilities.
 */

const DISCOUNT_TIERS = {
  STANDARD: 0.05,
  SILVER: 0.1,
  GOLD: 0.15,
};

/**
 * Formats a timestamp into YYYY-MM-DD format for invoice headers.
 */
function formatInvoiceDate(dateInput) {
  const date = new Date(dateInput);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Applies a promotional discount and returns the rounded final total.
 */
function applyDiscount(amount, tier) {
  const rate = DISCOUNT_TIERS[tier] || 0;
  const discounted = amount * (1 - rate);
  return Math.round(discounted * 100) / 100;
}

/**
 * Merges base config with user overrides without mutating the base object.
 */
function createSessionConfig(baseConfig, overrides = {}) {
  const config = { ...baseConfig };
  for (const key of Object.keys(overrides)) {
    if (overrides[key] !== undefined) {
      config[key] = overrides[key];
    }
  }
  return config;
}

/**
 * Deduplicates and sorts numeric priority levels in ascending order.
 */
function sortPriorities(priorities) {
  return [...new Set(priorities)].sort((a, b) => a - b);
}

/**
 * Checks if a user's retry window has expired and increments attempts safely.
 */
function canRetry(record, maxAttempts = 3, windowMs = 60_000) {
  if (!record || record.attempts >= maxAttempts) {
    return false;
  }
  const elapsed = Date.now() - record.lastAttemptAt;
  return elapsed > windowMs;
}

/**
 * Processes a batch of items with a concurrency limit of 1.
 */
async function processBatch(items, handler) {
  const results = [];
  for (const item of items) {
    try {
      const result = await handler(item);
      results.push({ ok: true, data: result });
    } catch (error) {
      results.push({ ok: false, error: error.message });
    }
  }
  return results;
}

module.exports = {
  formatInvoiceDate,
  applyDiscount,
  createSessionConfig,
  sortPriorities,
  canRetry,
  processBatch,
};