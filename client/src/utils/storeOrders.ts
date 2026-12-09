import { apiClient } from '../services/api.client.js';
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

export interface StoredCustomerOrder {
  id: string;
  orderNumber: string;
  totalPrice: number;
  status: string;
  holdExpiresAt?: string;
  createdAt: string;
  shippingName: string;
  shippingCity: string;
  itemCount: number;
  items: Array<{ title: string; sku: string; quantity: number; price: number }>;
}

export const FREE_SHIPPING_THRESHOLD = 75;
export const STANDARD_SHIPPING_FEE = 4.99;

const SHIPPING_KEY = 'voisen_shipping_info';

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

export async function submitCustomerOrder(params: {
  cart: CartItem[];
  shipping: CustomerShippingInfo;
  subtotal: number;
  shippingFee: number;
  totalItems: number;
  customerId?: string | null;
}): Promise<{ orderNumber: string; orderId: string }> {
  const { cart, shipping, subtotal, shippingFee, totalItems, customerId } = params;
  saveShippingInfo(shipping);

  const total = Number((subtotal + shippingFee).toFixed(2));
  const cartSig = `${shipping.email.trim()}:${total}:${cart.map((c) => `${c.sku}x${c.quantity}`).join(',')}`;
  const draftKey = 'voisen_pending_order_attempt';
  let orderId = `store-order-${Date.now()}`;
  let generatedOrderNum = `#${Math.floor(10000 + Math.random() * 89999)}`;

  try {
    const raw = sessionStorage.getItem(draftKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.cartSig === cartSig && Date.now() - parsed.ts < 120_000) {
        orderId = parsed.orderId;
        generatedOrderNum = parsed.generatedOrderNum;
      }
    }
    sessionStorage.setItem(draftKey, JSON.stringify({ cartSig, orderId, generatedOrderNum, ts: Date.now() }));
  } catch {
    // Ignore sessionStorage errors
  }

  const payload = {
    id: orderId,
    name: generatedOrderNum,
    order_number: generatedOrderNum,
    created_at: new Date().toISOString(),
    email: shipping.email.trim(),
    phone: shipping.phone.trim() || '+1 555-0100',
    currency: 'USD',
    total_price: total.toFixed(2),
    subtotal_price: subtotal.toFixed(2),
    financial_status: 'paid',
    customerId: customerId || null,
    shipping_address: {
      name: shipping.name.trim(),
      address1: shipping.address1.trim(),
      address2: shipping.address2?.trim() || undefined,
      city: shipping.city.trim(),
      province: shipping.province.trim(),
      province_code: shipping.province.trim().slice(0, 2).toUpperCase(),
      zip: shipping.zip.trim(),
      country: shipping.countryCode,
      country_code: shipping.countryCode,
      phone: shipping.phone.trim() || '+1 555-0100',
    },
    line_items: cart.map((item, idx) => ({
      id: `line-${Date.now()}-${idx + 1}`,
      product_id: item.id,
      variant_id: item.variantId || `var-${idx + 1}`,
      variant_title: item.variantName,
      title: item.title,
      sku: item.sku,
      quantity: item.quantity,
      price: item.price,
    })),
  };

  const res = await apiClient.post('/api/orders/simulate', payload);
  const saved = res.data?.data;
  try {
    sessionStorage.removeItem(draftKey);
  } catch {
    // Ignore
  }

  return {
    orderNumber: saved?.orderNumber || generatedOrderNum,
    orderId: saved?.id || orderId,
  };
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
    price: variant?.price || product.price,
    originalPrice: product.originalPrice,
    image: variant?.image || product.image,
    category: product.category,
  };
}
