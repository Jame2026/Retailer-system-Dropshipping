export interface CheckoutFingerprintCartItem {
  id: string; sku: string; variantId?: string | null; quantity: number;
}
export interface CheckoutFingerprintShipping {
  name: string; email: string; phone: string; address1: string; address2?: string;
  city: string; province: string; zip: string; countryCode: string;
}
export interface CheckoutFingerprintPricing {
  currency: string; subtotal: number; shipping: number; total: number;
  lines: Array<{ sku: string; variantId: string | null; quantity: number; unitPrice: number; lineTotal: number }>;
}

export function buildCartFingerprint(cart: CheckoutFingerprintCartItem[]): string {
  const items = cart.map((item) => ({ productId: item.id, sku: item.sku, variantId: item.variantId || null, quantity: item.quantity }))
    .sort((a, b) => `${a.sku}:${a.variantId || ''}:${a.productId}`.localeCompare(`${b.sku}:${b.variantId || ''}:${b.productId}`));
  return JSON.stringify(items);
}

/** Stable identity for a pending order, including the latest server price quote. */
export function buildCheckoutFingerprint(
  cart: CheckoutFingerprintCartItem[], shipping: CheckoutFingerprintShipping,
  customerId?: string | null, pricing?: CheckoutFingerprintPricing,
): string {
  const lines = pricing?.lines.map((line) => ({ ...line }))
    .sort((a, b) => `${a.sku}:${a.variantId || ''}`.localeCompare(`${b.sku}:${b.variantId || ''}`));
  return JSON.stringify({
    customerId: customerId || null,
    shipping: {
      name: shipping.name.trim(), email: shipping.email.trim().toLowerCase(), phone: shipping.phone.trim(),
      address1: shipping.address1.trim(), address2: shipping.address2?.trim() || '',
      city: shipping.city.trim(), province: shipping.province.trim(), zip: shipping.zip.trim(), countryCode: shipping.countryCode,
    },
    cart: buildCartFingerprint(cart),
    pricing: pricing ? { currency: pricing.currency, subtotal: pricing.subtotal, shipping: pricing.shipping, total: pricing.total, lines } : null,
  });
}
