import { OrderStatus } from '@prisma/client';
import { prisma } from '../database/client.js';
import { logger } from '../utils/logger.js';
import { createHttpError } from './reorder.helpers.js';
import { getStripe, paymentsAreLive } from '../integrations/stripe/stripe.client.js';
import { getPaymentSettings } from './paymentSettings.service.js';

/**
 * PaymentIntent for a storefront order (DS-15).
 *
 * The amount is read from the saved order every time — never from the browser —
 * so what Stripe charges is whatever the server already priced and stored. One
 * intent per order: a customer who closes the drawer and comes back resumes the
 * same intent rather than leaving a trail of abandoned ones.
 */

export interface PaymentIntentResult {
  clientSecret: string;
  paymentIntentId: string;
  amountCents: number;
  currency: string;
  orderNumber: string;
}

/** Cents are the authority; order.totalPrice is the stored float of the same figure. */
export function orderAmountCents(totalPrice: number): number {
  return Math.round(totalPrice * 100);
}

export async function createOrderPaymentIntent(orderId: string): Promise<PaymentIntentResult> {
  // Switched off in the admin panel, or never set up: say so plainly rather
  // than letting Stripe reject the call with something a shopper cannot read.
  if (!(await paymentsAreLive())) {
    throw createHttpError(
      'Card payments are switched off for this store right now. Please try again later.',
      503
    );
  }

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw createHttpError('Order not found', 404);

  if (order.status !== OrderStatus.PENDING_PAYMENT) {
    throw createHttpError('This order is not awaiting payment.', 409);
  }

  const amountCents = orderAmountCents(order.totalPrice);
  if (amountCents < 1) throw createHttpError('This order has no payable total.', 409);

  const currency = order.currency.toLowerCase();
  const stripe = await getStripe();

  // Sent as the *suffix*: Stripe rejects statement_descriptor outright on a card
  // charge, so the admin panel's descriptor is appended to the account's own
  // prefix instead. Absent means Stripe uses the account default.
  const { statementDescriptor } = await getPaymentSettings();
  const descriptor = statementDescriptor?.trim()
    ? { statement_descriptor_suffix: statementDescriptor.trim() }
    : {};

  if (order.paymentIntentId) {
    // An intent opened under the other mode does not exist for these keys, so a
    // store that switches test -> live must not strand the orders it already took.
    // Anything Stripe will not give us back simply means "open a fresh one".
    const existing = await stripe.paymentIntents.retrieve(order.paymentIntentId).catch((err: unknown) => {
      logger.warn(
        { orderId: order.id, intentId: order.paymentIntentId, reason: (err as Error).message },
        'Stored PaymentIntent could not be read — opening a new one'
      );
      return null;
    });
    const reusable =
      existing !== null &&
      (existing.status === 'requires_payment_method' || existing.status === 'requires_confirmation');
    if (existing && reusable && existing.client_secret) {
      // The cart cannot change after checkout, but re-price defensively anyway.
      const synced =
        existing.amount === amountCents && existing.currency === currency
          ? existing
          : await stripe.paymentIntents.update(existing.id, { amount: amountCents, currency });
      return {
        clientSecret: synced.client_secret ?? existing.client_secret,
        paymentIntentId: synced.id,
        amountCents,
        currency,
        orderNumber: order.orderNumber,
      };
    }
  }

  const intent = await stripe.paymentIntents.create(
    {
      amount: amountCents,
      currency,
      automatic_payment_methods: { enabled: true },
      ...descriptor,
      receipt_email: order.customerEmail,
      description: `Order ${order.orderNumber}`,
      // The webhook trusts nothing but this: it is how a Stripe event finds its order.
      metadata: { orderId: order.id, orderNumber: order.orderNumber },
      shipping: {
        name: order.shippingName,
        phone: order.customerPhone ?? undefined,
        address: {
          line1: order.shippingAddress1,
          line2: order.shippingAddress2 ?? undefined,
          city: order.shippingCity,
          state: order.shippingProvinceCode ?? order.shippingProvince,
          postal_code: order.shippingZip,
          country: order.shippingCountryCode,
        },
      },
    },
    { idempotencyKey: `pi:${order.id}` }
  );

  if (!intent.client_secret) throw createHttpError('Stripe did not return a client secret.', 502);

  await prisma.order.update({ where: { id: order.id }, data: { paymentIntentId: intent.id } });
  logger.info({ orderId: order.id, intentId: intent.id, amountCents }, 'PaymentIntent created for order');

  return {
    clientSecret: intent.client_secret,
    paymentIntentId: intent.id,
    amountCents,
    currency,
    orderNumber: order.orderNumber,
  };
}
