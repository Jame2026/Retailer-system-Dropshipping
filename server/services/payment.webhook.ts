import type Stripe from 'stripe';
import { prisma } from '../database/client.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { createHttpError } from './reorder.helpers.js';
import { getStripe, isStripeWebhookConfigured } from '../integrations/stripe/stripe.client.js';
import { markOrderPaid } from './order.checkout.js';

/**
 * Stripe webhook handling (DS-17).
 *
 * This is the only path that may mark an order paid. The browser's
 * `confirmPayment` result is never trusted: it tells the customer what happened,
 * while the money is confirmed here, against bytes Stripe signed.
 */

const PROVIDER = 'stripe';

/** Verify the signature over the exact bytes Stripe sent. Fails closed. */
export function verifyStripeEvent(rawBody: Buffer, signature: string | undefined): Stripe.Event {
  if (!isStripeWebhookConfigured()) {
    throw createHttpError('Stripe webhook secret is not configured.', 503);
  }
  if (!signature) throw createHttpError('Missing Stripe-Signature header.', 400);
  try {
    return getStripe().webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET.trim());
  } catch (err) {
    logger.warn({ reason: (err as Error).message }, 'Stripe webhook rejected: bad signature');
    throw createHttpError('Invalid Stripe signature.', 400);
  }
}

/** Claim an event id. False means this event was already recorded, so it is a replay. */
async function claimEvent(event: Stripe.Event, orderId: string | null): Promise<boolean> {
  try {
    await prisma.webhookEvent.create({
      data: { provider: PROVIDER, eventId: event.id, type: event.type, orderId },
    });
    return true;
  } catch (err) {
    if ((err as { code?: string }).code === 'P2002') return false;
    throw err;
  }
}

/** Release a claim so Stripe's retry can be processed after a failure mid-handling. */
async function releaseEvent(eventId: string): Promise<void> {
  await prisma.webhookEvent
    .deleteMany({ where: { provider: PROVIDER, eventId } })
    .catch(() => undefined);
}

function orderIdOf(intent: Stripe.PaymentIntent): string | null {
  const id = intent.metadata?.orderId;
  return typeof id === 'string' && id.length > 0 ? id : null;
}

export type StripeEventOutcome =
  | { handled: true; action: 'paid' | 'mismatch' | 'ignored' | 'failed' | 'processing' }
  | { handled: false; reason: 'duplicate' | 'unsupported' | 'no_order' };

export async function handleStripeEvent(event: Stripe.Event): Promise<StripeEventOutcome> {
  const supported = ['payment_intent.succeeded', 'payment_intent.payment_failed', 'payment_intent.processing'];
  if (!supported.includes(event.type)) {
    logger.debug({ type: event.type, eventId: event.id }, 'Stripe event ignored: not a type we act on');
    return { handled: false, reason: 'unsupported' };
  }

  const intent = event.data.object as Stripe.PaymentIntent;
  const orderId = orderIdOf(intent);
  if (!orderId) {
    logger.error({ eventId: event.id, intentId: intent.id }, 'Stripe event carries no orderId metadata');
    return { handled: false, reason: 'no_order' };
  }

  if (!(await claimEvent(event, orderId))) {
    logger.info({ eventId: event.id, type: event.type }, 'Stripe event ignored: already processed');
    return { handled: false, reason: 'duplicate' };
  }

  try {
    if (event.type === 'payment_intent.payment_failed') {
      logger.warn(
        { orderId, intentId: intent.id, reason: intent.last_payment_error?.message },
        'Stripe payment failed — order stays awaiting payment'
      );
      return { handled: true, action: 'failed' };
    }

    if (event.type === 'payment_intent.processing') {
      logger.info({ orderId, intentId: intent.id }, 'Stripe payment processing — not paid yet');
      return { handled: true, action: 'processing' };
    }

    // payment_intent.succeeded. amount_received is what actually landed, which is
    // what markOrderPaid checks against the order's own total.
    const result = await markOrderPaid(orderId, {
      amountCents: intent.amount_received,
      currency: intent.currency,
      reference: intent.id,
    });

    if (result.ok) return { handled: true, action: 'paid' };
    return { handled: true, action: result.reason === 'amount_mismatch' ? 'mismatch' : 'ignored' };
  } catch (err) {
    // Let Stripe retry: drop the claim so the replay is not mistaken for a duplicate.
    await releaseEvent(event.id);
    throw err;
  }
}
