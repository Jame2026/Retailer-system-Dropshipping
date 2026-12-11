import type { LiveOrder, LiveOrderItem } from '../components/storefront/CustomerOrderCard.js';

export function resolveCustomerRedirect(target: unknown): string {
  if (typeof target !== 'string' || !target.startsWith('/') || target.startsWith('//') || target.includes('\\') || /[\u0000-\u001f]/.test(target)) return '/user';
  try {
    const url = new URL(target, 'https://storefront.invalid');
    if (url.origin !== 'https://storefront.invalid' || url.pathname === '/admin' || url.pathname.startsWith('/admin/')) return '/user';
    return `${url.pathname}${url.search}${url.hash}`;
  } catch { return '/user'; }
}

export function findReorderMatch<T extends { variantId?: string; sku?: string; title: string }>(
  items: T[], target: Pick<LiveOrderItem, 'externalVariantId' | 'storeSku' | 'title'>
): T | undefined {
  if (target.externalVariantId) {
    const byVariant = items.find((item) => item.variantId === target.externalVariantId);
    if (byVariant) return byVariant;
  }
  if (target.storeSku) {
    const bySku = items.find((item) => item.sku === target.storeSku);
    if (bySku) return bySku;
  }
  return target.externalVariantId || target.storeSku
    ? undefined
    : items.find((item) => item.title === target.title);
}

export function parseCustomerOrders(value: unknown): LiveOrder[] {
  if (!value || typeof value !== 'object' || !Array.isArray((value as { orders?: unknown }).orders)) {
    throw new Error('The orders response was invalid. Please refresh and try again.');
  }
  const orders = (value as { orders: unknown[] }).orders;
  const valid = orders.every((order) => {
    if (!order || typeof order !== 'object') return false;
    const row = order as Partial<LiveOrder>;
    return typeof row.id === 'string' && typeof row.orderNumber === 'string' &&
      typeof row.status === 'string' && Array.isArray(row.items) &&
      row.items.every((item) => item && typeof item.title === 'string') && Array.isArray(row.fulfillments);
  });
  if (!valid) throw new Error('The orders response contained invalid order data. Please refresh and try again.');
  return orders as LiveOrder[];
}

export function matchesCustomerOrderStatus(status: string, filter: string): boolean {
  if (filter === 'ALL') return true;
  if (filter === 'IN_PROGRESS') return ['PROCESSING', 'HOLD_EXPIRED', 'DISPATCHED_TO_SUPPLIER', 'SUPPLIER_PROCESSING'].includes(status);
  if (filter === 'NEEDS_ATTENTION') return ['FAILED_BILLING', 'MANUAL_REVIEW'].includes(status);
  return status === filter;
}