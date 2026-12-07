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
