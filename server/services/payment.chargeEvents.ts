import type Stripe from 'stripe';
import { OrderStatus } from '@prisma/client';
import { prisma } from '../database/client.js';
import { logger } from '../utils/logger.js';
import { transitionOrder } from './order.stateMachine.js';

/**
 * Refund and dispute events from Stripe (DS-19, DS-20).
 *
 * A refund made in the admin panel or in the Stripe dashboard both arrive here
 * as `charge.refunded`, which is why the refund endpoint itself never writes
 * the order status: whatever the source, the money is confirmed by a signed
 * event before the order moves.
 */

export const CHARGE_EVENT_TYPES = [
  'charge.refunded',
  'charge.dispute.created',
  'charge.dispute.closed',
] as const;

export type ChargeEventAction = 'refunded' | 'partially_refunded' | 'disputed' | 'dispute_closed';

function intentIdOf(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null;
  return typeof value === 'string' ? value : value.id;
}

/** Charge events carry no order metadata, so the PaymentIntent id is the link back. */
export async function orderIdForChargeEvent(event: Stripe.Event): Promise<string | null> {
  const object = event.data.object as Stripe.Charge | Stripe.Dispute;
  const intentId = intentIdOf(object.payment_intent as string | { id: string } | null);
  if (!intentId) return null;

  const order = await prisma.order.findUnique({
    where: { paymentIntentId: intentId },
    select: { id: true },
  });
  return order?.id ?? null;
}

async function applyRefund(orderId: string, charge: Stripe.Charge): Promise<ChargeEventAction> {
  const refundedCents = charge.amount_refunded;
  const fullyRefunded = refundedCents >= charge.amount;

  // The amounts are recorded whatever the status allows, so the figures stay
  // true even when the order is locked mid-dispatch and cannot move yet.
  await prisma.order.update({
    where: { id: orderId },
    data: {
      refundedAmountCents: refundedCents,
      refundedAt: new Date(),
      lastRefundId: charge.refunds?.data?.[0]?.id ?? null,
      financialStatus: fullyRefunded ? 'refunded' : 'partially_refunded',
    },
  });

  if (!fullyRefunded) {
    logger.info({ orderId, refundedCents, chargeCents: charge.amount }, 'Partial refund recorded');
    return 'partially_refunded';
  }

  const result = await transitionOrder(orderId, OrderStatus.REFUNDED);
  if (!result.ok) {
    logger.warn(
      { orderId, current: result.current },
      'Full refund recorded, but the order could not move to REFUNDED'
    );
  }
  return 'refunded';
}

async function applyDispute(orderId: string, dispute: Stripe.Dispute, closed: boolean): Promise<ChargeEventAction> {
  await prisma.order.update({
    where: { id: orderId },
    data: {
      disputeStatus: dispute.status,
      disputeReason: dispute.reason,
      disputedAt: closed ? undefined : new Date(),
    },
  });

  const level = closed ? 'info' : 'error';
  logger[level](
    { orderId, disputeId: dispute.id, status: dispute.status, reason: dispute.reason, amount: dispute.amount },
    closed ? 'Stripe dispute closed' : 'Stripe dispute opened — this order needs an admin'
  );

  return closed ? 'dispute_closed' : 'disputed';
}

export async function handleChargeEvent(event: Stripe.Event, orderId: string): Promise<ChargeEventAction> {
  if (event.type === 'charge.refunded') {
    return applyRefund(orderId, event.data.object as Stripe.Charge);
  }
  const dispute = event.data.object as Stripe.Dispute;
  return applyDispute(orderId, dispute, event.type === 'charge.dispute.closed');
}
