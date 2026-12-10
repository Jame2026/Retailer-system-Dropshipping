import type Stripe from 'stripe';
import { prisma } from '../database/client.js';
import { logger } from '../utils/logger.js';
import { createHttpError } from './reorder.helpers.js';
import { getStripe } from '../integrations/stripe/stripe.client.js';
import { refundableView } from './paymentRefund.service.js';
import { listAudit } from './auditLog.service.js';
import { toCents } from './paymentAdmin.service.js';

/**
 * One payment, assembled for the admin detail page (DS-37).
 *
 * Stripe is asked for the refunds and disputes it holds, but it is never the
 * reason the page fails: if the call errors the stored figures are still shown
 * and `stripeError` explains the gap.
 */

/**
 * Stripe's own view of a payment, flattened. Annotated rather than inferred:
 * the inferred form names types inside the stripe package, which tsc refuses
 * to emit as a portable declaration.
 */
export interface StripeMoneyEvent {
  id: string;
  amountCents: number;
  status: string | null;
  reason: string | null;
  createdAt: Date;
}

export interface StripeSideView {
  paymentIntentId: string;
  stripeStatus: string;
  amountCents: number;
  amountReceivedCents: number;
  currency: string;
  paymentMethod: string[];
  refunds: StripeMoneyEvent[];
  disputes: StripeMoneyEvent[];
}

export interface TimelineEntry {
  at: Date;
  label: string;
  detail?: string;
}

/**
 * Derived from the order's own timestamps. Real per-transition history needs
 * the status-history table in DS-18; until then these columns are the record.
 */
export function buildTimeline(order: {
  createdAt: Date; paidAt: Date | null; releasedAt: Date | null;
  dispatchedAt: Date | null; cancelledAt: Date | null; refundedAt: Date | null;
  disputedAt: Date | null; status: string; financialStatus: string;
}, fulfilments: Array<{ createdAt: Date; trackingNumber: string; status: string }>): TimelineEntry[] {
  const entries: TimelineEntry[] = [{ at: order.createdAt, label: 'Order created' }];

  if (order.paidAt) entries.push({ at: order.paidAt, label: 'Payment captured' });
  if (order.releasedAt) entries.push({ at: order.releasedAt, label: 'Released from hold buffer' });
  if (order.dispatchedAt) entries.push({ at: order.dispatchedAt, label: 'Sent to supplier' });
  for (const f of fulfilments) {
    entries.push({ at: f.createdAt, label: 'Tracking added', detail: `${f.trackingNumber} (${f.status})` });
  }
  if (order.disputedAt) entries.push({ at: order.disputedAt, label: 'Dispute opened' });
  if (order.refundedAt) entries.push({ at: order.refundedAt, label: 'Refund recorded' });
  if (order.cancelledAt) entries.push({ at: order.cancelledAt, label: 'Order cancelled' });

  return entries.sort((a, b) => a.at.getTime() - b.at.getTime());
}

async function fetchStripeSide(paymentIntentId: string): Promise<StripeSideView> {
  const stripe = await getStripe();
  const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
  const [refunds, disputes] = await Promise.all([
    stripe.refunds.list({ payment_intent: paymentIntentId, limit: 20 }),
    stripe.disputes.list({ payment_intent: paymentIntentId, limit: 10 }),
  ]);
  return {
    paymentIntentId: intent.id,
    stripeStatus: intent.status,
    amountCents: intent.amount,
    amountReceivedCents: intent.amount_received,
    currency: intent.currency,
    paymentMethod: intent.payment_method_types,
    refunds: refunds.data.map((r) => ({
      id: r.id, amountCents: r.amount, status: r.status, reason: r.reason,
      createdAt: new Date(r.created * 1000),
    })),
    disputes: disputes.data.map((d) => ({
      id: d.id, amountCents: d.amount, status: d.status, reason: d.reason,
      createdAt: new Date(d.created * 1000),
    })),
  };
}

export async function getPaymentDetail(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: { select: { title: true, storeSku: true, quantity: true, price: true } },
      fulfillments: { select: { createdAt: true, trackingNumber: true, status: true } },
    },
  });
  if (!order) throw createHttpError('Order not found', 404);

  let stripeSide: StripeSideView | null = null;
  let stripeError: string | null = null;
  if (order.paymentIntentId) {
    try {
      stripeSide = await fetchStripeSide(order.paymentIntentId);
    } catch (error) {
      stripeError = (error as Stripe.errors.StripeError).message || 'Could not read this payment from Stripe.';
      logger.warn({ orderId, err: stripeError }, 'Stripe detail lookup failed');
    }
  }

  return {
    order: {
      id: order.id,
      orderNumber: order.orderNumber,
      customerEmail: order.customerEmail,
      currency: order.currency,
      totalCents: toCents(order.totalPrice),
      subtotalCents: toCents(order.subtotalPrice),
      shippingCents: toCents(order.totalShipping),
      status: order.status,
      financialStatus: order.financialStatus,
      paidAt: order.paidAt,
      createdAt: order.createdAt,
      disputeStatus: order.disputeStatus,
      disputeReason: order.disputeReason,
      disputedAt: order.disputedAt,
      items: order.items.map((i) => ({ ...i, unitPriceCents: toCents(i.price) })),
    },
    refundable: refundableView(order),
    stripe: stripeSide,
    stripeError,
    timeline: buildTimeline(order, order.fulfillments),
    auditTrail: await listAudit({ targetId: order.id, limit: 20 }),
  };
}
