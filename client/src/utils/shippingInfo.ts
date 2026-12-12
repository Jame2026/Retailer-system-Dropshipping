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

const US_STATE_CODES = new Set([
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY',
  'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND',
  'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC',
]);

const US_STATE_NAMES = new Set([
  'alabama', 'alaska', 'arizona', 'arkansas', 'california', 'colorado', 'connecticut', 'delaware', 'florida',
  'georgia', 'hawaii', 'idaho', 'illinois', 'indiana', 'iowa', 'kansas', 'kentucky', 'louisiana', 'maine',
  'maryland', 'massachusetts', 'michigan', 'minnesota', 'mississippi', 'missouri', 'montana', 'nebraska',
  'nevada', 'new hampshire', 'new jersey', 'new mexico', 'new york', 'north carolina', 'north dakota', 'ohio',
  'oklahoma', 'oregon', 'pennsylvania', 'rhode island', 'south carolina', 'south dakota', 'tennessee',
  'texas', 'utah', 'vermont', 'virginia', 'washington', 'west virginia', 'wisconsin', 'wyoming',
  'district of columbia',
]);

function isValidUsState(value: string): boolean {
  const trimmed = value.trim();
  return US_STATE_CODES.has(trimmed.toUpperCase()) || US_STATE_NAMES.has(trimmed.toLowerCase());
}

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
  if (shipping.countryCode === 'US') {
    if (!isValidUsState(shipping.province)) return 'Please enter a valid US state (for example TX or Texas), or switch Country.';
    if (!/\b\d{5}\b/.test(shipping.zip.trim())) return 'Please enter a valid 5-digit US ZIP code.';
  } else if (shipping.zip.trim().length < 3) {
    return 'Please enter a valid ZIP/postal code (at least 3 characters).';
  }
  return null;
}
