/**
 * Socio3 Formatting Helpers
 */

/**
 * Truncates an Ethereum address to 0x1234...5678 format
 */
export function formatAddress(address: any, startChars = 6, endChars = 4): string {
  if (!address || typeof address !== 'string') return '';
  if (address.length <= startChars + endChars) return address;
  return `${address.slice(0, startChars)}...${address.slice(-endChars)}`;
}

/**
 * Formats a Sparks number with comma separators (e.g., 1,500 Sparks)
 */
export function formatSparks(amount: number): string {
  return new Intl.NumberFormat('en-US').format(amount);
}

/**
 * Formats a POL amount for display. Returns '' for zero or dust (< 0.0001),
 * so tiny on-chain tips never show up as "7e-11".
 */
export function formatPol(amount?: number | string | null): string {
  const value = Number(amount || 0);
  if (!isFinite(value) || value < 0.0001) return '';
  return value.toFixed(4).replace(/\.?0+$/, '');
}

/**
 * Formats a timestamp into relative time (e.g. 2h ago, 3d ago)
 */
export function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diffMs = now - timestamp;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

