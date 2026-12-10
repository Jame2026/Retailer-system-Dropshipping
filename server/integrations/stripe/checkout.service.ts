import Stripe from 'stripe';
import { prisma } from '../../database/client.js';
import { env } from '../../config/env.js';
import { getStripeClient } from './stripe.client.js';
import { createHttpError } from '../../services/reorder.helpers.js';

export async function createOrderCheckoutSession(orderId: string, customerEmail: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order) throw createHttpError('Order not found.', 404);
  if (order.customerEmail.toLowerCase() !== customerEmail.trim().toLowerCase()) throw createHttpError('The order details could not be verified.', 404);
  if (order.status !== 'PENDING_PAYMENT') throw createHttpError('This order is no longer awaiting payment.', 409);
  if (!order.items.length) throw createHttpError('This order has no payable items.', 400);
  const stripe = getStripeClient();
  if (order.stripeCheckoutSessionId) {
    const old = await stripe.checkout.sessions.retrieve(order.stripeCheckoutSessionId);
    if (old.status === 'open' && old.url) return { url: old.url, sessionId: old.id };
  }
  const currency = order.currency.toLowerCase();
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = order.items.map((item) => {
    const cents = Math.round(Number(item.price) * 100);
    if (!Number.isSafeInteger(cents) || cents < 1 || !Number.isInteger(item.quantity) || item.quantity < 1) throw createHttpError('Invalid saved order item amount.', 400);
    return { quantity: item.quantity, price_data: { currency, unit_amount: cents, product_data: { name: item.title.slice(0, 250) } } };
  });
  const shippingCents = Math.round(Number(order.totalShipping) * 100);
  if (shippingCents > 0) lineItems.push({ quantity: 1, price_data: { currency, unit_amount: shippingCents, product_data: { name: 'Shipping' } } });
  const expectedCents = Math.round(Number(order.totalPrice) * 100);
  const computedCents = lineItems.reduce((sum, line) => sum + (line.price_data?.unit_amount ?? 0) * (line.quantity ?? 1), 0);
  if (!Number.isSafeInteger(expectedCents) || expectedCents < 1 || computedCents !== expectedCents) throw createHttpError('Saved order total does not match its line items.', 409);
  const base = env.STORE_URL.replace(/\/$/, '');
  const session = await stripe.checkout.sessions.create({
    mode: 'payment', customer_email: order.customerEmail,
    client_reference_id: order.id, metadata: { orderId: order.id, orderNumber: order.orderNumber },
    payment_intent_data: { metadata: { orderId: order.id, orderNumber: order.orderNumber } },
    line_items: lineItems,
    success_url: `${base}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/checkout/cancel?order_id=${encodeURIComponent(order.id)}`,
  });
  if (!session.url) throw new Error('Stripe did not return a Checkout URL.');
  await prisma.order.update({ where: { id: order.id }, data: { stripeCheckoutSessionId: session.id } });
  return { url: session.url, sessionId: session.id };
}
