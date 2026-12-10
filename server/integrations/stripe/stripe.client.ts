import Stripe from 'stripe';
import { env } from '../../config/env.js';
let client: Stripe | null = null;
export function getStripeClient(): Stripe {
  if (!env.STRIPE_SECRET_KEY) {
    const error = new Error('Stripe payments are not configured. Add STRIPE_SECRET_KEY to the server environment.');
    (error as Error & { statusCode?: number }).statusCode = 503;
    throw error;
  }
  if (!client) client = new Stripe(env.STRIPE_SECRET_KEY);
  return client;
}
