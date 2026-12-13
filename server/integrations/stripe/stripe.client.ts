import Stripe from 'stripe';
import { createHttpError } from '../../services/reorder.helpers.js';
import {
  getPaymentSettings,
  onPaymentSettingsChanged,
} from '../../services/paymentSettings.service.js';

export const STRIPE_API_VERSION = '2026-11-18.endive';

let client: Stripe | null = null;
let clientKey: string | null = null;
let testStub: Stripe | null = null;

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

export async function stripeWebhookSecret(): Promise<string> {
  return (await getPaymentSettings()).webhookSecret;
}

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
