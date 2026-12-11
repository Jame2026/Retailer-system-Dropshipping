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

export const EMPTY_SHIPPING_INFO: CustomerShippingInfo = {
  name: '', email: '', phone: '', address1: '', address2: '',
  city: '', province: '', zip: '', countryCode: 'US',
};

const SUPPORTED_COUNTRY_CODES = new Set([
  'US', 'CA', 'GB', 'AU', 'DE', 'FR', 'NL', 'SE', 'JP', 'SG', 'NZ', 'IE', 'CH',
]);

function stringField(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

/** Treat browser storage as untrusted input; only restore known string fields. */
export function normalizeShippingInfo(value: unknown): CustomerShippingInfo {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ...EMPTY_SHIPPING_INFO };
  const source = value as Record<string, unknown>;
  const rawCountry = stringField(source.countryCode).trim().toUpperCase();
  return {
    name: stringField(source.name),
    email: stringField(source.email),
    phone: stringField(source.phone),
    address1: stringField(source.address1),
    address2: stringField(source.address2),
    city: stringField(source.city),
    province: stringField(source.province),
    zip: stringField(source.zip),
    countryCode: SUPPORTED_COUNTRY_CODES.has(rawCountry) ? rawCountry : EMPTY_SHIPPING_INFO.countryCode,
  };
}

export function validateShippingInfo(value: unknown): string | null {
  const shipping = normalizeShippingInfo(value);
  if (!shipping.name.trim()) return 'Please enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(shipping.email.trim())) return 'Please enter a valid email address.';
  if (!shipping.address1.trim()) return 'Please enter your street address.';
  if (!shipping.city.trim() || !shipping.province.trim()) return 'Please complete city and state/province.';
  if (shipping.zip.trim().length < 3) return 'Please enter a valid ZIP/postal code (at least 3 characters).';
  return null;
}