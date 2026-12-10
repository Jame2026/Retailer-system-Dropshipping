import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import supertest from 'supertest';
import Stripe from 'stripe';
import { installFakes, orders, resetStore, seedOrder } from './helpers/fakeOrderStore.js';

const TEST_SECRET = 'whsec_test_signature_secret';
let request: ReturnType<typeof supertest>;
let stripe: Stripe;
let events = new Map<string, any>();

before(async () => {
  process.env.STRIPE_SECRET_KEY = 'sk_test_unit_test_only';
  process.env.STRIPE_WEBHOOK_SECRET = TEST_SECRET;
  await installFakes();
  const { prisma } = await import('../database/client.js');
  Object.defineProperty(prisma, 'webhookEvent', { configurable: true, value: {
    async create({ data }: any) {
      const key = `${data.provider}:${data.eventId}`;
      if (events.has(key)) { const error: any = new Error('unique'); error.code = 'P2002'; throw error; }
      events.set(key, { ...data, processedAt: null });
    },
    async findUnique({ where }: any) { return events.get(`${where.provider_eventId.provider}:${where.provider_eventId.eventId}`) ?? null; },
    async update({ where, data }: any) { Object.assign(events.get(`${where.provider_eventId.provider}:${where.provider_eventId.eventId}`), data); },
    async delete({ where }: any) { events.delete(`${where.provider_eventId.provider}:${where.provider_eventId.eventId}`); },
  } });
  stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const { captureRawBody } = await import('../middleware/verifyCjWebhook.js');
  const { default: routes } = await import('../routes/index.js');
  const { errorHandler } = await import('../middleware/errorHandler.js');
  const app = express();
  app.use(express.json({ verify: captureRawBody }));
  app.use('/', routes as unknown as express.Router);
  app.use(errorHandler);
  request = supertest(app);
});

beforeEach(() => { resetStore(); events.clear(); });

describe('POST /webhooks/stripe', () => {
  function eventPayload(orderId: string) {
    return {
      id: 'evt_test_checkout_paid', object: 'event', api_version: '2025-02-24.acacia', created: Math.floor(Date.now() / 1000),
      type: 'checkout.session.completed', livemode: false, pending_webhooks: 1,
      data: { object: {
        id: 'cs_test_saved_order', object: 'checkout.session', mode: 'payment', payment_status: 'paid',
        status: 'complete', amount_total: 2999, currency: 'usd', client_reference_id: orderId,
        metadata: { orderId, orderNumber: '#1001' }, payment_intent: 'pi_test_reference',
      } },
    };
  }
  async function send(payload: unknown, valid = true) {
    const raw = JSON.stringify(payload);
    const signature = valid
      ? stripe.webhooks.generateTestHeaderString({ payload: raw, secret: TEST_SECRET })
      : 't=1,v1=invalid';
    return request.post('/webhooks/stripe').set('Content-Type', 'application/json').set('stripe-signature', signature).send(raw);
  }

  it('rejects a missing or invalid signature without changing an order', async () => {
    const order = seedOrder({ status: 'PENDING_PAYMENT', financialStatus: 'pending', totalPrice: 29.99, currency: 'USD', stripeCheckoutSessionId: 'cs_test_saved_order' });
    const response = await send(eventPayload(order.id), false);
    assert.equal(response.status, 400);
    assert.equal(orders.get(order.id)!.status, 'PENDING_PAYMENT');
    assert.equal(events.size, 0);
  });

  it('marks a correctly paid order once and ignores a duplicate event ID', async () => {
    const order = seedOrder({ status: 'PENDING_PAYMENT', financialStatus: 'pending', totalPrice: 29.99, currency: 'USD', stripeCheckoutSessionId: 'cs_test_saved_order', paidAmountCents: null, paidAt: null });
    const payload = eventPayload(order.id);
    const first = await send(payload);
    const duplicate = await send(payload);
    assert.equal(first.status, 200);
    assert.equal(duplicate.status, 200);
    assert.equal(duplicate.body.duplicate, true);
    assert.equal(orders.get(order.id)!.status, 'PENDING_HOLD');
    assert.equal(orders.get(order.id)!.paidAmountCents, 2999);
    assert.equal(orders.get(order.id)!.stripePaymentIntentId, 'pi_test_reference');
    assert.equal(events.size, 1);
  });
});
