import { randomUUID } from 'node:crypto';
import { OrderStatus } from '@prisma/client';
import { prisma } from '../database/client.js';
import { env } from '../config/env.js';
import { markOrderPaid } from './order.checkout.js';
import { createHttpError } from './reorder.helpers.js';

export type DemoPaymentOutcome = 'success' | 'failed' | 'cancelled';

const OUTCOME_MESSAGES: Record<DemoPaymentOutcome, string> = {
  success: 'Demo payment successful. Your order is now in the payment hold period.',
  failed: 'Demo payment declined. Your order is still unpaid; you can retry.',
  cancelled: 'Demo payment cancelled. Your order is still unpaid; you can retry.',
};

/** Simulated payments are strictly for local development; they are never a real charge. */
export async function simulateOrderPayment(orderId: string, email: string, outcome: DemoPaymentOutcome) {
  if (env.NODE_ENV === 'production' || !env.DEMO_PAYMENTS_ENABLED) {
    throw createHttpError('Demo payments are disabled.', 404);
  }

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (order?.customerEmail.toLowerCase() !== email.trim().toLowerCase()) {
    throw createHttpError('The order details could not be verified.', 404);
  }
  if (order.status !== OrderStatus.PENDING_PAYMENT) {
    throw createHttpError('This order is no longer awaiting payment.', 409);
  }

  const reference = `demo_${randomUUID()}`;
  if (outcome === 'success') {
    const result = await markOrderPaid(orderId, {
      amountCents: Math.round(Number(order.totalPrice) * 100),
      currency: order.currency,
      reference,
    });
    if (!result.ok) {
      throw createHttpError('The order could not be marked as paid. Please refresh and try again.', 409);
    }
  } else {
    const { count } = await prisma.order.updateMany({
      where: { id: orderId, status: OrderStatus.PENDING_PAYMENT },
      data: { financialStatus: outcome },
    });
    if (count !== 1) {
      throw createHttpError('The order changed while payment was being processed. Please refresh.', 409);
    }
  }

  await prisma.webhookEvent
    .create({ data: { provider: 'demo', eventId: reference, type: `demo.payment.${outcome}` } })
    .catch(() => undefined);

  const updated = await prisma.order.findUnique({ where: { id: orderId } });
  return {
    orderId,
    orderNumber: order.orderNumber,
    outcome,
    status: updated?.status ?? order.status,
    financialStatus: updated?.financialStatus ?? order.financialStatus,
    message: OUTCOME_MESSAGES[outcome],
  };
}
