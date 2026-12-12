/**
 * Robust currency parsing and formatting utilities for startup financial metrics,
 * capital raised calculations, check sizes, and target raises.
 */

/**
 * Parses user input or API extracted values into a clean positive integer in USD.
 * Handles:
 *  - Numbers: 2500000 -> 2500000
 *  - Shorthand abbreviations: "$2.5M", "2.5m", "10M" -> 2500000, 10000000
 *  - Thousands shorthand: "$750k", "750K", "500k" -> 750000, 500000
 *  - Billions shorthand: "$1.2B", "1.2b" -> 1200000000
 *  - Formatted commas: "$2,500,000", "500,000" -> 2500000, 500000
 *  - Bootstrapped / Zero indicators: "$0", "0", "bootstrapped", "self-funded", "none" -> 0
 *  - Fallbacks: undefined, null, or unparseable strings -> 0
 */
export function parseCurrencyInput(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') {
    if (isNaN(value) || !isFinite(value)) return 0;
    return Math.max(0, Math.round(value));
  }

  const raw = String(value).trim();
  if (!raw) return 0;

  const lower = raw.toLowerCase();
  if (
    lower === 'bootstrapped' || 
    lower === 'self-funded' || 
    lower === 'none' || 
    lower === 'n/a' || 
    lower === 'pre-seed' || 
    lower === 'pre-funding' ||
    lower === '0' ||
    lower === '$0'
  ) {
    return 0;
  }

  let multiplier = 1;
  if (lower.includes('b') || lower.includes('billion')) {
    multiplier = 1_000_000_000;
  } else if (lower.includes('m') || lower.includes('million') || lower.includes('mm')) {
    multiplier = 1_000_000;
  } else if (lower.includes('k') || lower.includes('thousand')) {
    multiplier = 1_000;
  }

  // Strip all non-numeric and non-decimal characters (except leading minus if any)
  const cleaned = raw.replace(/[^0-9.]/g, '');
  if (!cleaned) return 0;

  const parsedFloat = parseFloat(cleaned);
  if (isNaN(parsedFloat) || !isFinite(parsedFloat)) return 0;

  const total = Math.max(0, Math.round(parsedFloat * multiplier));
  return total;
}

/**
 * Standard abbreviated venture currency formatter.
 * E.g.
 *  - 2500000 -> "$2.5M"
 *  - 10000000 -> "$10M"
 *  - 750000 -> "$750k"
 *  - 0 -> "$0"
 */
export function formatCurrency(val: number | string | undefined | null, defaultValue: string = '$0'): string {
  const num = parseCurrencyInput(val);
  if (num === 0) return defaultValue;

  if (num >= 1_000_000_000) {
    const b = num / 1_000_000_000;
    return `$${b.toFixed(b % 1 === 0 ? 0 : 1)}B`;
  }
  if (num >= 1_000_000) {
    const m = num / 1_000_000;
    return `$${m.toFixed(m % 1 === 0 ? 0 : 1)}M`;
  }
  if (num >= 1_000) {
    const k = num / 1_000;
    return `$${k.toFixed(k % 1 === 0 ? 0 : 0)}k`;
  }
  return `$${num.toLocaleString()}`;
}

/**
 * Specific capital raised formatter that explicitly distinguishes Bootstrapped / Self-Funded
 * from venture equity-backed profiles.
 */
export function formatCapitalRaised(
  val: number | string | undefined | null, 
  options: { labelBootstrapped?: boolean } = { labelBootstrapped: true }
): string {
  const num = parseCurrencyInput(val);
  if (num <= 0) {
    return options.labelBootstrapped !== false ? '$0 (Bootstrapped)' : '$0';
  }
  return formatCurrency(num);
}

/**
 * Full currency format with standard comma groupings.
 * E.g. 2500000 -> "$2,500,000"
 */
export function formatFullCurrency(val: number | string | undefined | null): string {
  const num = parseCurrencyInput(val);
  return `$${num.toLocaleString()}`;
}
