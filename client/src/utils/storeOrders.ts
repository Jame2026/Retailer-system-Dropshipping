import { apiClient } from '../services/api.client.js';
import { buildCheckoutFingerprint } from './checkoutFingerprint.js';
import { CartItem } from '../context/CartContext.js';

export interface CustomerShippingInfo {
  name: string;
  email: string;
  phone: string;
  address1: string;
  address2?: string;
  city: string;
  province: string;
  zip: string;
  countryCode: string;
}

/**
 * Display copy only — mirrors FREE_SHIPPING_THRESHOLD_CENTS / STANDARD_SHIPPING_FEE_CENTS in
 * `server/services/cart.service.ts`, which is the authority for what is actually charged.
 * Keep the two in step; a mismatch shows a wrong figure but cannot overcharge a customer.
 */
export const FREE_SHIPPING_THRESHOLD = 75;
export const STANDARD_SHIPPING_FEE = 4.99;

const SHIPPING_KEY = 'voisen_shipping_info';
export const PENDING_ORDER_STORAGE_KEY = 'voisen_pending_payment_order';

export const EMPTY_SHIPPING_INFO: CustomerShippingInfo = {
  name: '',
  email: '',
  phone: '',
  address1: '',
  address2: '',
  city: '',
  province: '',
  zip: '',
  countryCode: 'US',
};

export function loadSavedShippingInfo(): CustomerShippingInfo {
  try {
    const raw = localStorage.getItem(SHIPPING_KEY);
    if (raw) return { ...EMPTY_SHIPPING_INFO, ...JSON.parse(raw) };
  } catch {
    // Ignore storage errors
  }
  return EMPTY_SHIPPING_INFO;
}

export function saveShippingInfo(info: CustomerShippingInfo): void {
  try {
    localStorage.setItem(SHIPPING_KEY, JSON.stringify(info));
  } catch {
    // Ignore storage errors
  }
}

export function validateShippingInfo(shipping: CustomerShippingInfo): string | null {
  if (!shipping.name.trim()) return 'Please enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(shipping.email.trim())) return 'Please enter a valid email address.';
  if (!shipping.address1.trim()) return 'Please enter your street address.';
  if (!shipping.city.trim() || !shipping.province.trim()) {
    return 'Please complete city and state/province.';
  }
  if (shipping.zip.trim().length < 3) {
    return 'Please enter a valid ZIP/postal code (at least 3 characters).';
  }
  return null;
}

/**
 * Place an order (DS-13/DS-14).
 *
 * Sends only what the customer chose — SKU, variant and quantity — plus the shipping
 * address. Prices, shipping and the total are resolved by the server from the catalog
 * and returned here, so a tampered browser cannot change what an order costs. The order
 * is created awaiting payment; the development-only demo payment is handled separately.
 */
export interface PendingStoreOrder {
  orderNumber: string; orderId: string; email: string; subtotal: number; shipping: number; total: number; checkoutFingerprint: string;
}

/** Creates or resumes an unpaid order. Payment is handled separately by the demo checkout page. */
export async function submitCustomerOrder(params: {
  cart: CartItem[]; shipping: CustomerShippingInfo; customerId?: string | null; pricedCart: PricedCart;
}): Promise<PendingStoreOrder> {
  const { cart, shipping, customerId, pricedCart } = params;
  saveShippingInfo(shipping);
  const pendingKey = PENDING_ORDER_STORAGE_KEY;
  const checkoutFingerprint = buildCheckoutFingerprint(cart, shipping, customerId, pricedCart);
  try {
    const pending = JSON.parse(localStorage.getItem(pendingKey) || 'null');
    if (pending?.orderId && pending?.checkoutFingerprint === checkoutFingerprint) return pending as PendingStoreOrder;
  } catch { /* Ignore malformed local pending-order data and create a fresh order. */ }

  const payload = {
    shipping: {
      name: shipping.name.trim(), email: shipping.email.trim(), phone: shipping.phone.trim() || null,
      address1: shipping.address1.trim(), address2: shipping.address2?.trim() || null,
      city: shipping.city.trim(), province: shipping.province.trim(), zip: shipping.zip.trim(), countryCode: shipping.countryCode,
    },
    items: cart.map((item) => ({ productId: item.id || null, sku: item.sku, variantId: item.variantId || null, quantity: item.quantity })),
  };
  const res = await apiClient.post('/api/orders/checkout', payload);
  const saved = res.data?.data;
  if (!saved?.orderNumber || !saved?.id) throw new Error('The order could not be confirmed. Please try again.');
  const pendingOrder: PendingStoreOrder = {
    orderId: saved.id, orderNumber: saved.orderNumber, email: shipping.email.trim(),
    subtotal: Number(saved.subtotal) || 0, shipping: Number(saved.shipping) || 0, total: Number(saved.total) || 0, checkoutFingerprint,
  };
  try { localStorage.setItem(pendingKey, JSON.stringify(pendingOrder)); } catch { /* Server order remains valid if browser storage is unavailable. */ }
  return pendingOrder;
}
/** Legacy Stripe helper retained for future provider setup; not used by active storefront checkout. */
export async function createStripeCheckoutSession(order: PendingStoreOrder): Promise<string> {
  const payment = await apiClient.post(`/api/orders/${encodeURIComponent(order.orderId)}/payment-session`, { email: order.email });
  const url = payment.data?.data?.url;
  if (typeof url !== 'string' || !url.startsWith('https://')) throw new Error('A secure payment link was not returned.');
  return url;
}
export interface PricedCartLine {
  productId: string;
  sku: string;
  variantId: string | null;
  variantName: string | null;
  title: string;
  image: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface PricedCart {
  currency: string;
  lines: PricedCartLine[];
  subtotal: number;
  shipping: number;
  total: number;
  freeShippingThreshold: number;
}

/**
 * Ask the server what this cart costs. The returned total is the amount that will be
 * charged; the locally computed figures are only a placeholder until this resolves.
 */
export async function priceCartOnServer(cart: CartItem[]): Promise<PricedCart> {
  const res = await apiClient.post('/api/orders/price-cart', {
    items: cart.map((item) => ({
      productId: item.id || null,
      sku: item.sku,
      variantId: item.variantId || null,
      quantity: item.quantity,
    })),
  });
  return res.data?.data as PricedCart;
}

export function buildCartPayload(
  product: { id: string; sku: string; title: string; price: number; originalPrice?: number; image: string; category?: string; variants?: Array<{ vid: string; name: string; sku: string; price: number; image?: string }> },
  variant = product.variants?.[0]
): Omit<CartItem, 'quantity'> {
  return {
    id: product.id,
    sku: variant?.sku || product.sku,
    variantId: variant?.vid,
    variantName: variant?.name,
    title: product.title,
    price: variant?.price ?? product.price,
    originalPrice: product.originalPrice,
    image: variant?.image || product.image,
    category: product.category,
  };
}
