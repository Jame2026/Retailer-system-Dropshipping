import type { StoreLineItem } from '../types/order.types.js';
function meaningfulString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const normalized = String(value).trim();
  if (!normalized || normalized.toLowerCase() === 'undefined' || normalized.toLowerCase() === 'null') return null;
  return normalized;
}
export function normalizeStoreLineItem(item: StoreLineItem) {
  const externalLineItemId = meaningfulString(item.id) ?? ('line-' + Date.now());
  const externalProductId = meaningfulString(item.product_id);
  const externalVariantId = meaningfulString(item.variant_id) ?? externalProductId ?? externalLineItemId;
  const storeSku = meaningfulString(item.sku) ?? ('UNMAPPED-' + externalLineItemId);
  const title = meaningfulString(item.title) ?? meaningfulString(item.name) ?? meaningfulString(item.product_title) ?? storeSku;
  const quantityValue = Number(item.quantity);
  const priceValue = Number(item.price);
  return { externalLineItemId, externalProductId, externalVariantId, title, variantTitle: meaningfulString(item.variant_title), storeSku, quantity: Number.isFinite(quantityValue) && quantityValue > 0 ? Math.floor(quantityValue) : 1, price: Number.isFinite(priceValue) && priceValue >= 0 ? priceValue : 0 };
}