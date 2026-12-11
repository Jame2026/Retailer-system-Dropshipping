import Stripe from 'stripe';
import { createHttpError } from '../../services/reorder.helpers.js';
import {
  getPaymentSettings,
  onPaymentSettingsChanged,
} from '../../services/paymentSettings.service.js';

/**
 * The one place a Stripe client is built (DS-15, rewired for DS-37).
 *
 * The key comes from the admin panel's saved settings, falling back to
 * STRIPE_SECRET_KEY in .env. The built client is cached against the key that
 * built it, so rotating the key in the admin panel takes effect on the very
 * next call instead of after a restart.
 */

export const STRIPE_API_VERSION = '2026-11-18.endive';

let client: Stripe | null = null;
let clientKey: string | null = null;
let testStub: Stripe | null = null;

// Any settings change drops the cached client; the next caller rebuilds it.
onPaymentSettingsChanged(() => {
  client = null;
  clientKey = null;
});

export async function isStripeConfigured(): Promise<boolean> {
  if (testStub) return true;
  const settings = await getPaymentSettings();
  return settings.secretKey.length > 0;
}

export async function isStripeWebhookConfigured(): Promise<boolean> {
  const settings = await getPaymentSettings();
  return settings.webhookSecret.length > 0;
}

/** The signing secret the webhook route must verify against. */
export async function stripeWebhookSecret(): Promise<string> {
  return (await getPaymentSettings()).webhookSecret;
}

/** True when the store may take money: switched on, with a usable secret key. */
export async function paymentsAreLive(): Promise<boolean> {
  if (testStub) return true;
  const settings = await getPaymentSettings();
  return settings.enabled && settings.secretKey.length > 0;
}

function build(secretKey: string): Stripe {
  return new Stripe(secretKey, {
    apiVersion: STRIPE_API_VERSION,
    typescript: true,
    maxNetworkRetries: 2,
    appInfo: { name: 'Retailer Dropshipping', version: '1.0.0' },
  });
}

export async function getStripe(): Promise<Stripe> {
  // An injected test stub counts as configured; nothing else can set this.
  if (testStub) return testStub;

  const { secretKey } = await getPaymentSettings();
  if (!secretKey) {
    throw createHttpError('Card payments are not set up on this store yet.', 503);
  }
  if (!client || clientKey !== secretKey) {
    client = build(secretKey);
    clientKey = secretKey;
  }
  return client;
}

/** Build a throwaway client for a key being tested, without touching the cache. */
export function stripeForKey(secretKey: string): Stripe {
  return build(secretKey);
}

export function __setStripeClientForTests(stub: Stripe | null): void {
  testStub = stub;
  client = null;
  clientKey = null;
}
