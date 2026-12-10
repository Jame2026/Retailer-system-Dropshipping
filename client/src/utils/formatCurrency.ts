export function formatCurrency(amount: number | string | undefined | null, currency: string = 'USD'): string {
  const numeric = typeof amount === 'number' ? amount : Number(amount) || 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeric);
}

export function formatCategoryLabel(raw?: string, fallback: string = 'Featured'): string {
  if (!raw || !raw.trim()) return fallback;
  const leaf = raw.split(/[>›]/).pop()?.trim() || raw.trim();
  return leaf
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Money that arrives from the payments API as integer cents (DS-37).
 * Kept apart from `formatCurrency` so a cents figure is never passed to the
 * float version by accident, which would show $1.00 as $100.00.
 */
export function formatCents(cents: number | null | undefined, currency: string = 'USD'): string {
  return formatCurrency((cents ?? 0) / 100, currency.toUpperCase());
}

/** Parse a typed amount ("12.50") into whole cents; null when it is not a usable number. */
export function parseCents(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100);
}
