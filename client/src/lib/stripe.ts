import { loadStripe, type Stripe, type Appearance } from '@stripe/stripe-js';
import { apiClient } from '../services/api.client.js';
import { env } from '../config/env.js';

/**
 * Stripe.js loader (DS-15, made runtime-configurable in DS-37).
 *
 * The publishable key now comes from the server, because the admin panel is
 * where keys are set and a key baked in at build time could not follow a
 * rotation without a rebuild. `VITE_STRIPE_PUBLISHABLE_KEY` is still honoured
 * as a fallback, so an install that never opens the admin page keeps working.
 */

export interface StorePaymentConfig {
  enabled: boolean;
  mode: 'test' | 'live';
  publishableKey: string;
  currency: string;
  demoEnabled?: boolean;
}

const envKey = env.VITE_STRIPE_PUBLISHABLE_KEY.trim();

const FALLBACK: StorePaymentConfig = {
  enabled: envKey.length > 0,
  mode: envKey.startsWith('pk_live_') ? 'live' : 'test',
  publishableKey: envKey,
  currency: 'USD',
  demoEnabled: false,
};

const CONFIG_TTL_MS = 10_000;
let configPromise: Promise<StorePaymentConfig> | null = null;
let configFetchedAt = 0;

/** Fetched once per page load (or refreshed after admin settings changes / short TTL). */
export function loadPaymentConfig(force = false): Promise<StorePaymentConfig> {
  if (force || !configPromise || Date.now() - configFetchedAt > CONFIG_TTL_MS) {
    configFetchedAt = Date.now();
    configPromise = apiClient
      .get('/api/payments/config')
      .then((res) => {
        const data = res.data?.data as StorePaymentConfig | undefined;
        if (!data) return FALLBACK;
        // An install that has not saved a key in the admin panel yet still has
        // the build-time one, so fall back per field rather than wholesale.
        return {
          ...data,
          publishableKey: data.publishableKey || FALLBACK.publishableKey,
          demoEnabled: Boolean(data.demoEnabled),
        };
      })
      .catch(() => FALLBACK);
  }
  return configPromise;
}

/** Drop the cached config after the keys change. */
export function resetPaymentConfig(): void {
  configPromise = null;
  configFetchedAt = 0;
}

const loaders = new Map<string, Promise<Stripe | null>>();

/** One Stripe.js instance per publishable key, loaded on first use. */
export function getStripePromise(publishableKey: string): Promise<Stripe | null> | null {
  const key = publishableKey.trim();
  if (!key) return null;
  if (!loaders.has(key)) loaders.set(key, loadStripe(key));
  return loaders.get(key) ?? null;
}

/** For callers outside React that only need whatever key the store is using. */
export async function getConfiguredStripe(): Promise<Stripe | null> {
  const config = await loadPaymentConfig();
  return getStripePromise(config.publishableKey) ?? null;
}

/**
 * Match the Payment Element to the storefront palette (storefront-theme.css). Stripe renders in an
 * iframe and cannot read CSS variables, so the values are repeated here: amber, not bright gold,
 * because Stripe also uses colorPrimary for text.
 */
export const stripeAppearance: Appearance = {
  theme: 'stripe',
  variables: {
    colorPrimary: '#8A5A0B',
    colorText: '#1C1917',
    colorTextSecondary: '#57534E',
    colorDanger: '#E11D48',
    colorBackground: '#FFFFFF',
    borderRadius: '8px',
    fontSizeBase: '14px',
    spacingUnit: '4px',
  },
  rules: {
    '.Input': { borderColor: '#E7E5E4', boxShadow: 'none' },
    '.Input:focus': { borderColor: '#8A5A0B', boxShadow: '0 0 0 2px rgba(242, 179, 61, 0.25)' },
    '.Label': { fontWeight: '600', fontSize: '12px', color: '#57534E' },
  },
};
