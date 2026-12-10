import Stripe from 'stripe';
import { env } from '../../config/env.js';
import { createHttpError } from '../../services/reorder.helpers.js';

export const STRIPE_API_VERSION = '2026-11-18.endive';

let client: Stripe | null = null;

export function isStripeConfigured(): boolean {
  return env.STRIPE_SECRET_KEY.trim().length > 0;
}

export function isStripeWebhookConfigured(): boolean {
  return env.STRIPE_WEBHOOK_SECRET.trim().length > 0;
}

export function getStripe(): Stripe {
  // An injected test stub counts as configured; nothing else can set this.
  if (client) return client;
  if (!isStripeConfigured()) {
    throw createHttpError('Card payments are not set up on this store yet.', 503);
  }
  {
    client = new Stripe(env.STRIPE_SECRET_KEY.trim(), {
      apiVersion: STRIPE_API_VERSION,
      typescript: true,
      maxNetworkRetries: 2,
      appInfo: { name: 'Retailer Dropshipping', version: '1.0.0' },
    });
  }
  return client;
}

export function __setStripeClientForTests(stub: Stripe | null): void {
  client = stub;
}
