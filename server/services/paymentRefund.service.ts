import type Stripe from 'stripe';
import { prisma } from '../database/client.js';
import { logger } from '../utils/logger.js';
import { createHttpError } from './reorder.helpers.js';
import { getStripe } from '../integrations/stripe/stripe.client.js';
import { AUDIT_ACTIONS, recordAudit } from './auditLog.service.js';
import type { SettingsActor } from './paymentSettings.service.js';

/**
 * Refunds issued from the admin panel (DS-19).
 *
 * Two rules shape this file. The refundable amount is computed on the server
 * from what Stripe actually captured, never from the form. And the order's
 * status is not touched here: `charge.refunded` arrives signed by Stripe a
 * moment later and is what moves the order, so a refund made in the Stripe
 * dashboard and one made here leave the database in the same state.
 */

export interface RefundableView {
  paidCents: number;
  refundedCents: number;
  refundableCents: number;
  currency: string;
  paymentIntentId: string | null;
}

export interface RefundResult {
  refundId: string;
  amountCents: number;
  currency: string;
  status: string;
  refundableCentsAfter: number;
}

type RefundOrder = {
  id: string;
  orderNumber: string;
  currency: string;
  paidAmountCents: number | null;
  refundedAmountCents: number;
  paymentIntentId: string | null;
};

export function refundableView(order: RefundOrder): RefundableView {
  const paidCents = order.paidAmountCents ?? 0;
  const refundedCents = order.refundedAmountCents ?? 0;
  return {
    paidCents,
    refundedCents,
    refundableCents: Math.max(paidCents - refundedCents, 0),
    currency: order.currency,
    paymentIntentId: order.paymentIntentId,
  };
}

/** All amounts are integer cents; a non-integer or out-of-range request is refused here. */
export function assertRefundAmount(requestedCents: number | null, view: RefundableView): number {
  if (view.refundableCents <= 0) {
    throw createHttpError('There is nothing left to refund on this order.', 409);
  }
  if (requestedCents === null) return view.refundableCents;

  if (!Number.isInteger(requestedCents)) {
    throw createHttpError('The refund amount must be a whole number of cents.', 400);
  }
  if (requestedCents < 1) {
    throw createHttpError('The refund amount must be at least 1 cent.', 400);
  }
  if (requestedCents > view.refundableCents) {
    throw createHttpError(
      `That is more than is left to refund (${view.refundableCents} cents available).`,
      400
    );
  }
  return requestedCents;
}

async function loadOrder(orderId: string): Promise<RefundOrder> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orderNumber: true,
      currency: true,
      paidAmountCents: true,
      refundedAmountCents: true,
      paymentIntentId: true,
    },
  });
  if (!order) throw createHttpError('Order not found', 404);
  return order;
}

export async function getRefundable(orderId: string): Promise<RefundableView> {
  return refundableView(await loadOrder(orderId));
}

export async function refundOrder(
  orderId: string,
  requestedCents: number | null,
  actor: SettingsActor
): Promise<RefundResult> {
  const order = await loadOrder(orderId);
  const view = refundableView(order);

  if (!view.paymentIntentId) {
    throw createHttpError('This order has no Stripe payment to refund.', 409);
  }
  const amountCents = assertRefundAmount(requestedCents, view);

  const stripe = await getStripe();
  let refund: Stripe.Refund;
  try {
    refund = await stripe.refunds.create(
      {
        payment_intent: view.paymentIntentId,
        amount: amountCents,
        metadata: { orderId: order.id, orderNumber: order.orderNumber, actor: actor.email },
      },
      // Stable for one logical request: a double-clicked button refunds once,
      // while a deliberate second refund has a different amount already refunded.
      { idempotencyKey: `refund:${order.id}:${view.refundedCents}:${amountCents}` }
    );
  } catch (error) {
    const message = (error as Stripe.errors.StripeError).message || 'Stripe refused the refund.';
    logger.error({ orderId, amountCents, err: message }, 'Stripe refund failed');
    throw createHttpError(`Stripe refused the refund: ${message}`, 502);
  }

  await recordAudit({
    actorId: actor.adminId,
    actorEmail: actor.email,
    action: AUDIT_ACTIONS.refundIssued,
    targetType: 'order',
    targetId: order.id,
    before: { refundedCents: view.refundedCents, refundableCents: view.refundableCents },
    after: { refundId: refund.id, amountCents, status: refund.status },
  });

  logger.info(
    { orderId, refundId: refund.id, amountCents, actor: actor.email },
    'Refund submitted to Stripe — order status waits for charge.refunded'
  );

  return {
    refundId: refund.id,
    amountCents,
    currency: refund.currency,
    status: refund.status ?? 'pending',
    refundableCentsAfter: view.refundableCents - amountCents,
  };
}
