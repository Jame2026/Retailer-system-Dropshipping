import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakes, orders, resetStore, seedOrder } from './helpers/fakeOrderStore.js';

type IntentModule = typeof import('../services/payment.intent.js');

let createOrderPaymentIntent: IntentModule['createOrderPaymentIntent'];
let setStripeStub: (stub: any) => void;

/** Calls the stub recorded, so each test can assert on what Stripe was asked for. */
let created: any[] = [];
let updated: any[] = [];
let retrieveResult: any = null;
let retrieveError: Error | null = null;

function stripeStub() {
  return {
    paymentIntents: {
      async create(params: any, options: any) {
        created.push({ params, options });
        return { id: 'pi_new', client_secret: 'pi_new_secret', status: 'requires_payment_method', ...params };
      },
      async retrieve(id: string) {
        if (retrieveError) throw retrieveError;
        return retrieveResult ? { id, ...retrieveResult } : null;
      },
      async update(id: string, params: any) {
        updated.push({ id, params });
        return { id, client_secret: 'pi_existing_secret', ...retrieveResult, ...params };
      },
    },
  };
}

function seedUnpaid(totalPrice: number, extra: Record<string, any> = {}) {
  return seedOrder({
    status: 'PENDING_PAYMENT',
    financialStatus: 'pending',
    currency: 'USD',
    totalPrice,
    subtotalPrice: totalPrice,
    paymentIntentId: null,
    ...extra,
  });
}

before(async () => {
  await installFakes();
  const client = await import('../integrations/stripe/stripe.client.js');
  setStripeStub = client.__setStripeClientForTests;
  const mod = await import('../services/payment.intent.js');
  createOrderPaymentIntent = mod.createOrderPaymentIntent;
});

beforeEach(() => {
  resetStore();
  created = [];
  updated = [];
  retrieveResult = null;
  retrieveError = null;
  setStripeStub(stripeStub() as any);
});

describe('A payment is always for the amount the server stored (DS-15)', () => {
  it('charges the order total in cents, never a browser figure', async () => {
    const order = seedUnpaid(68.49);

    const result = await createOrderPaymentIntent(order.id);

    assert.equal(created.length, 1);
    assert.equal(created[0].params.amount, 6849);
    assert.equal(created[0].params.currency, 'usd');
    assert.equal(result.amountCents, 6849);
    assert.equal(result.clientSecret, 'pi_new_secret');
  });

  it('tags the intent with the order id so the webhook can find it', async () => {
    const order = seedUnpaid(10.0);

    await createOrderPaymentIntent(order.id);

    assert.equal(created[0].params.metadata.orderId, order.id);
    assert.equal(created[0].params.metadata.orderNumber, order.orderNumber);
  });

  it('sends an idempotency key so a double click cannot open two intents', async () => {
    const order = seedUnpaid(10.0);
    await createOrderPaymentIntent(order.id);
    assert.equal(created[0].options.idempotencyKey, `pi:${order.id}`);
  });

  it('remembers the intent on the order', async () => {
    const order = seedUnpaid(10.0);
    await createOrderPaymentIntent(order.id);
    assert.equal(orders.get(order.id)!.paymentIntentId, 'pi_new');
  });

  it('rounds half-cent totals the same way the paid check does', async () => {
    const order = seedUnpaid(19.995);
    const result = await createOrderPaymentIntent(order.id);
    assert.equal(result.amountCents, 2000);
  });
});

describe('Orders that must not be paid (DS-15)', () => {
  it('refuses an order that is not awaiting payment', async () => {
    const order = seedUnpaid(10.0, { status: 'PENDING_HOLD', financialStatus: 'paid' });

    await assert.rejects(
      () => createOrderPaymentIntent(order.id),
      (err: any) => err.statusCode === 409
    );
    assert.equal(created.length, 0, 'no intent may be opened for a non-payable order');
  });

  it('refuses an order that does not exist', async () => {
    await assert.rejects(
      () => createOrderPaymentIntent('00000000-0000-0000-0000-000000000000'),
      (err: any) => err.statusCode === 404
    );
  });

  it('refuses an order with a zero total', async () => {
    const order = seedUnpaid(0);
    await assert.rejects(() => createOrderPaymentIntent(order.id), (err: any) => err.statusCode === 409);
  });
});

describe('Returning to a payment already started (DS-15)', () => {
  it('resumes the existing intent rather than opening another', async () => {
    const order = seedUnpaid(10.0, { paymentIntentId: 'pi_existing' });
    retrieveResult = {
      status: 'requires_payment_method',
      client_secret: 'pi_existing_secret',
      amount: 1000,
      currency: 'usd',
    };

    const result = await createOrderPaymentIntent(order.id);

    assert.equal(created.length, 0, 'the first intent is reused');
    assert.equal(result.clientSecret, 'pi_existing_secret');
  });

  it('corrects an intent whose amount no longer matches the order', async () => {
    const order = seedUnpaid(25.0, { paymentIntentId: 'pi_existing' });
    retrieveResult = {
      status: 'requires_payment_method',
      client_secret: 'pi_existing_secret',
      amount: 1000,
      currency: 'usd',
    };

    const result = await createOrderPaymentIntent(order.id);

    assert.equal(updated.length, 1);
    assert.equal(updated[0].params.amount, 2500);
    assert.equal(result.amountCents, 2500);
  });

  it('opens a fresh intent when the stored one can no longer be paid', async () => {
    const order = seedUnpaid(10.0, { paymentIntentId: 'pi_dead' });
    retrieveResult = { status: 'canceled', client_secret: 'pi_dead_secret', amount: 1000, currency: 'usd' };

    const result = await createOrderPaymentIntent(order.id);

    assert.equal(created.length, 1);
    assert.equal(result.clientSecret, 'pi_new_secret');
  });
});

describe('Switching Stripe mode does not strand existing orders (DS-37)', () => {
  it('opens a fresh intent when the stored one belongs to the other mode', async () => {
    const order = seedUnpaid(42.0, { paymentIntentId: 'pi_from_test_mode' });

    // What live keys answer when asked for an intent created with test keys.
    retrieveError = Object.assign(new Error('No such payment_intent: pi_from_test_mode'), {
      type: 'StripeInvalidRequestError',
    });

    const result = await createOrderPaymentIntent(order.id);

    assert.equal(result.amountCents, 4200);
    assert.equal(created.length, 1, 'a replacement intent was opened');
    assert.equal(orders.get(order.id)!.paymentIntentId, 'pi_new');
  });
});
