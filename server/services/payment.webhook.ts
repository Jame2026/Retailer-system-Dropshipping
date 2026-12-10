import type Stripe from 'stripe';
import { prisma } from '../database/client.js';
import { logger } from '../utils/logger.js';
import { createHttpError } from './reorder.helpers.js';
import { getStripe, stripeWebhookSecret } from '../integrations/stripe/stripe.client.js';
import { markOrderPaid } from './order.checkout.js';
import {
  CHARGE_EVENT_TYPES,
  handleChargeEvent,
  orderIdForChargeEvent,
  type ChargeEventAction,
} from './payment.chargeEvents.js';

/**
 * Stripe webhook handling (DS-17).
 *
 * This is the only path that may mark an order paid. The browser's
 * `confirmPayment` result is never trusted: it tells the customer what happened,
 * while the money is confirmed here, against bytes Stripe signed.
 */

const PROVIDER = 'stripe';

/**
 * Verify the signature over the exact bytes Stripe sent. Fails closed.
 * The signing secret comes from the admin panel's settings, falling back to
 * STRIPE_WEBHOOK_SECRET in .env (DS-37).
 */
export async function verifyStripeEvent(
  rawBody: Buffer,
  signature: string | undefined
): Promise<Stripe.Event> {
  const secret = (await stripeWebhookSecret()).trim();
  if (!secret) {
    throw createHttpError('Stripe webhook secret is not configured.', 503);
  }
  if (!signature) throw createHttpError('Missing Stripe-Signature header.', 400);
  try {
    const stripe = await getStripe();
    return stripe.webhooks.constructEvent(rawBody, signature, secret);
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

const INTENT_EVENT_TYPES = [
  'payment_intent.succeeded',
  'payment_intent.payment_failed',
  'payment_intent.processing',
];

export type StripeEventAction = 'paid' | 'mismatch' | 'ignored' | 'failed' | 'processing' | ChargeEventAction;

export type StripeEventOutcome =
  | { handled: true; action: StripeEventAction }
  | { handled: false; reason: 'duplicate' | 'unsupported' | 'no_order' };

export async function handleStripeEvent(event: Stripe.Event): Promise<StripeEventOutcome> {
  const isIntentEvent = INTENT_EVENT_TYPES.includes(event.type);
  const isChargeEvent = (CHARGE_EVENT_TYPES as readonly string[]).includes(event.type);

  if (!isIntentEvent && !isChargeEvent) {
    logger.debug({ type: event.type, eventId: event.id }, 'Stripe event ignored: not a type we act on');
    return { handled: false, reason: 'unsupported' };
  }

  // A PaymentIntent names its order in metadata; a charge or dispute does not,
  // so it is matched back through the stored PaymentIntent id.
  const orderId = isIntentEvent
    ? orderIdOf(event.data.object as Stripe.PaymentIntent)
    : await orderIdForChargeEvent(event);

  if (!orderId) {
    logger.error({ eventId: event.id, type: event.type }, 'Stripe event could not be matched to an order');
    return { handled: false, reason: 'no_order' };
  }

  if (!(await claimEvent(event, orderId))) {
    logger.info({ eventId: event.id, type: event.type }, 'Stripe event ignored: already processed');
    return { handled: false, reason: 'duplicate' };
  }

  try {
    if (isChargeEvent) {
      return { handled: true, action: await handleChargeEvent(event, orderId) };
    }

    const intent = event.data.object as Stripe.PaymentIntent;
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
