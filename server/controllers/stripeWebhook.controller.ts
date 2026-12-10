import { Request, Response } from 'express';
import Stripe from 'stripe';
import { prisma } from '../database/client.js';
import { env } from '../config/env.js';
import { getStripeClient } from '../integrations/stripe/stripe.client.js';
import { markOrderPaid } from '../services/order.checkout.js';
import { logger } from '../utils/logger.js';
type RawRequest = Request & { rawBody?: Buffer };
export async function handleStripeWebhook(req: Request, res: Response) {
  if (!env.STRIPE_WEBHOOK_SECRET) return res.status(503).json({ error: 'Webhook is not configured.' });
  const raw = (req as RawRequest).rawBody;
  const signature = req.get('stripe-signature');
  if (!raw || !signature) return res.status(400).json({ error: 'Missing signed webhook payload.' });
  let event: Stripe.Event;
  try { event = getStripeClient().webhooks.constructEvent(raw, signature, env.STRIPE_WEBHOOK_SECRET); }
  catch (error) {
    logger.warn({ error }, 'Stripe webhook signature rejected');
    return res.status(400).json({ error: 'Invalid webhook signature.' });
  }
  let created = false;
  try {
    await prisma.webhookEvent.create({ data: { provider: 'stripe', eventId: event.id, eventType: event.type } });
    created = true;
  } catch (error: any) {
    if (error?.code !== 'P2002') {
      logger.error({ error }, 'Could not record Stripe webhook event');
      return res.status(500).json({ error: 'Webhook storage is unavailable.' });
    }
    const prior = await prisma.webhookEvent.findUnique({ where: { provider_eventId: { provider: 'stripe', eventId: event.id } } });
    if (prior?.processedAt) return res.status(200).json({ received: true, duplicate: true });
    return res.status(503).json({ error: 'Event is already processing. Retry shortly.' });
  }
  try {
    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
      const session = event.data.object as Stripe.Checkout.Session;
      const orderId = session.metadata?.orderId;
      if (!orderId || session.mode !== 'payment') throw new Error('Invalid order metadata on Checkout event.');
      if (session.payment_status === 'paid') {
        const order = await prisma.order.findUnique({ where: { id: orderId } });
        if (!order || order.stripeCheckoutSessionId !== session.id) throw new Error('Checkout Session does not match saved order.');
        if (session.amount_total === null || !session.currency) throw new Error('Missing captured amount or currency.');
        const result = await markOrderPaid(orderId, {
          amountCents: session.amount_total, currency: session.currency,
          reference: typeof session.payment_intent === 'string' ? session.payment_intent : session.id,
        });
        const intentId = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
        if (intentId) await prisma.order.update({ where: { id: orderId }, data: { stripePaymentIntentId: intentId } });
        logger.info({ eventId: event.id, orderId, paid: result.ok }, 'Stripe payment event processed');
      }
    } else if (event.type === 'checkout.session.async_payment_failed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const orderId = session.metadata?.orderId;
      if (orderId) {
        const order = await prisma.order.findUnique({ where: { id: orderId } });
        if (order?.stripeCheckoutSessionId === session.id && order.status === 'PENDING_PAYMENT') {
          await prisma.order.update({ where: { id: orderId }, data: { financialStatus: 'failed' } });
        }
      }
    }
    await prisma.webhookEvent.update({
      where: { provider_eventId: { provider: 'stripe', eventId: event.id } },
      data: { processedAt: new Date() },
    });
    return res.status(200).json({ received: true });
  } catch (error) {
    if (created) await prisma.webhookEvent.delete({ where: { provider_eventId: { provider: 'stripe', eventId: event.id } } }).catch(() => undefined);
    logger.error({ error, eventId: event.id, eventType: event.type }, 'Stripe webhook processing failed');
    return res.status(500).json({ error: 'Webhook processing failed. Stripe may retry this event.' });
  }
}
