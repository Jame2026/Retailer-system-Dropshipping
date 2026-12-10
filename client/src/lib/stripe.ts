import { loadStripe, type Stripe, type Appearance } from '@stripe/stripe-js';
import { env } from '../config/env.js';

/**
 * Stripe.js loader (DS-15).
 *
 * The publishable key is meant to be public, but the store must still work
 * without it: when it is unset the checkout shows a plain "payments not
 * configured" notice instead of a dead form.
 */

const publishableKey = env.VITE_STRIPE_PUBLISHABLE_KEY.trim();

export const isStripeConfigured = publishableKey.length > 0;

let stripePromise: Promise<Stripe | null> | null = null;

/** One Stripe.js instance for the whole app; loaded on first use, not at boot. */
export function getStripePromise(): Promise<Stripe | null> | null {
  if (!isStripeConfigured) return null;
  if (!stripePromise) stripePromise = loadStripe(publishableKey);
  return stripePromise;
}

/** Match the Payment Element to the storefront: brand teal, slate text, 8px radii. */
export const stripeAppearance: Appearance = {
  theme: 'stripe',
  variables: {
    colorPrimary: '#0E7C70',
    colorText: '#0F172A',
    colorTextSecondary: '#475569',
    colorDanger: '#E11D48',
    colorBackground: '#FFFFFF',
    borderRadius: '8px',
    fontSizeBase: '14px',
    spacingUnit: '4px',
  },
  rules: {
    '.Input': { borderColor: '#E2E8F0', boxShadow: 'none' },
    '.Input:focus': { borderColor: '#0E7C70', boxShadow: '0 0 0 2px rgba(14, 124, 112, 0.10)' },
    '.Label': { fontWeight: '600', fontSize: '12px', color: '#475569' },
  },
};
