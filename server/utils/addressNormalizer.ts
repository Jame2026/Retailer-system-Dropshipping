export interface NormalizedAddress {
  name: string;
  address1: string;
  address2?: string | null;
  city: string;
  stateCode: string;
  stateName: string;
  zipCode: string;
  country: string;
  countryCode: string;
  phone: string;
  isValid: boolean;
  validationErrors: string[];
}

const US_STATES: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California',
  CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia',
  HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri',
  MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey',
  NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio',
  OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina',
  SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont',
  VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
  DC: 'District of Columbia',
};

const STATE_NAMES_TO_CODE: Record<string, string> = Object.entries(US_STATES).reduce(
  (acc, [code, name]) => {
    acc[name.toLowerCase()] = code;
    return acc;
  },
  {} as Record<string, string>
);

const COUNTRY_NAMES: Record<string, string> = {
  US: 'United States', CA: 'Canada', GB: 'United Kingdom', AU: 'Australia',
  DE: 'Germany', FR: 'France', NL: 'Netherlands', SE: 'Sweden',
  JP: 'Japan', SG: 'Singapore', NZ: 'New Zealand', IE: 'Ireland', CH: 'Switzerland',
};

export function normalizeAddress(raw: {
  name?: string;
  address1?: string;
  address2?: string | null;
  city?: string;
  province?: string;
  province_code?: string | null;
  zip?: string;
  country?: string;
  country_code?: string;
  phone?: string | null;
}): NormalizedAddress {
  const errors: string[] = [];

  const name = (raw.name || '').trim();
  if (!name) errors.push('Recipient name is required');

  const address1 = (raw.address1 || '').trim();
  if (!address1) errors.push('Street address line 1 is required');

  const address2 = raw.address2 ? raw.address2.trim() : null;

  const city = (raw.city || '').trim();
  if (!city) errors.push('City is required');

  const countryCode = (raw.country_code || 'US').trim().toUpperCase() || 'US';
  const rawCountry = (raw.country || '').trim();
  const country = COUNTRY_NAMES[countryCode] || (rawCountry && rawCountry.toUpperCase() !== countryCode ? rawCountry : countryCode);

  const rawZip = (raw.zip || '').trim();
  let zipCode = rawZip;
  let stateCode = (raw.province_code || '').toUpperCase().trim();
  let stateName = (raw.province || '').trim();

  if (countryCode === 'US') {
    const zipMatch = rawZip.match(/\b\d{5}\b/);
    zipCode = zipMatch ? zipMatch[0] : rawZip;
    if (!/^\d{5}$/.test(zipCode)) {
      errors.push(`Invalid US 5-digit ZIP code: ${rawZip}`);
    }

    if (stateCode && US_STATES[stateCode]) {
      stateName = US_STATES[stateCode];
    } else if (stateName && STATE_NAMES_TO_CODE[stateName.toLowerCase()]) {
      stateCode = STATE_NAMES_TO_CODE[stateName.toLowerCase()];
      stateName = US_STATES[stateCode];
    } else {
      errors.push(`Invalid US state/province: ${stateName || stateCode}`);
    }
  } else {
    if (rawZip.length < 3) {
      errors.push(`Invalid postal code: ${rawZip}`);
    }
    if (!stateName && !stateCode) {
      errors.push('State or province is required');
    } else {
      stateName = stateName || stateCode;
      stateCode = stateCode || stateName.slice(0, 10).toUpperCase();
    }
  }

  const cleanPhone = (raw.phone || '').replace(/[^\d+]/g, '');
  const phone = cleanPhone.length >= 10 ? cleanPhone : '+10000000000';

  return {
    name,
    address1,
    address2,
    city,
    stateCode,
    stateName,
    zipCode,
    country,
    countryCode,
    phone,
    isValid: errors.length === 0,
    validationErrors: errors,
  };
}
