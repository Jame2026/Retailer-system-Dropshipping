import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakes, orders, resetStore, seedOrder } from './helpers/fakeOrderStore.js';
import { installWebhookEventFake, resetWebhookEvents, webhookEvents } from './helpers/fakeWebhookEvents.js';

type WebhookModule = typeof import('../services/payment.webhook.js');

let handleStripeEvent: WebhookModule['handleStripeEvent'];

/** An order as checkout leaves it: priced, unpaid, not dispatchable. */
function seedUnpaid(totalPrice: number, extra: Record<string, any> = {}) {
  return seedOrder({
    status: 'PENDING_PAYMENT',
    financialStatus: 'pending',
    currency: 'USD',
    totalPrice,
    subtotalPrice: totalPrice,
    paidAmountCents: null,
    paidAt: null,
    holdExpiresAt: new Date(Date.now() + 60_000),
    manualReviewNotes: null,
    ...extra,
  });
}

/** The shape of a Stripe event, trimmed to what the handler reads. */
function paymentEvent(
  type: string,
  opts: { id?: string; orderId?: string | null; amountReceived?: number; currency?: string }
): any {
  return {
    id: opts.id ?? 'evt_1',
    type,
    data: {
      object: {
        id: 'pi_123',
        amount_received: opts.amountReceived ?? 0,
        currency: opts.currency ?? 'usd',
        metadata: opts.orderId === null ? {} : { orderId: opts.orderId },
        last_payment_error: { message: 'card declined' },
      },
    },
  };
}

before(async () => {
  await installFakes();
  await installWebhookEventFake();
  const mod = await import('../services/payment.webhook.js');
  handleStripeEvent = mod.handleStripeEvent;
});

beforeEach(() => {
  resetStore();
  resetWebhookEvents();
});

describe('Only a Stripe event can mark an order paid (DS-17)', () => {
  it('releases a correctly paid order into the hold buffer', async () => {
    const order = seedUnpaid(68.49);

    const outcome = await handleStripeEvent(
      paymentEvent('payment_intent.succeeded', { orderId: order.id, amountReceived: 6849 })
    );

    assert.deepEqual(outcome, { handled: true, action: 'paid' });
    const stored = orders.get(order.id)!;
    assert.equal(stored.status, 'PENDING_HOLD');
    assert.equal(stored.financialStatus, 'paid');
    assert.equal(stored.paidAmountCents, 6849);
  });

  it('sends an underpayment to manual review instead of fulfilment', async () => {
    const order = seedUnpaid(68.49);

    const outcome = await handleStripeEvent(
      paymentEvent('payment_intent.succeeded', { orderId: order.id, amountReceived: 1000 })
    );

    assert.deepEqual(outcome, { handled: true, action: 'mismatch' });
    assert.equal(orders.get(order.id)!.status, 'MANUAL_REVIEW');
  });

  it('sends a wrong-currency payment to manual review', async () => {
    const order = seedUnpaid(29.99);

    const outcome = await handleStripeEvent(
      paymentEvent('payment_intent.succeeded', { orderId: order.id, amountReceived: 2999, currency: 'eur' })
    );

    assert.deepEqual(outcome, { handled: true, action: 'mismatch' });
    assert.equal(orders.get(order.id)!.status, 'MANUAL_REVIEW');
  });
});

describe('Replayed and unusable events (DS-17)', () => {
  it('ignores a second delivery of the same event id', async () => {
    const order = seedUnpaid(10.0);
    const event = paymentEvent('payment_intent.succeeded', {
      id: 'evt_dup',
      orderId: order.id,
      amountReceived: 1000,
    });

    const first = await handleStripeEvent(event);
    const second = await handleStripeEvent(event);

    assert.deepEqual(first, { handled: true, action: 'paid' });
    assert.deepEqual(second, { handled: false, reason: 'duplicate' });
    assert.equal(webhookEvents.size, 1, 'the event id is stored exactly once');
  });

  it('records every handled event id', async () => {
    const order = seedUnpaid(10.0);
    await handleStripeEvent(
      paymentEvent('payment_intent.succeeded', { id: 'evt_a', orderId: order.id, amountReceived: 1000 })
    );
    assert.ok(webhookEvents.has('stripe:evt_a'));
  });

  it('refuses an event with no orderId metadata', async () => {
    const outcome = await handleStripeEvent(
      paymentEvent('payment_intent.succeeded', { orderId: null, amountReceived: 1000 })
    );
    assert.deepEqual(outcome, { handled: false, reason: 'no_order' });
    assert.equal(webhookEvents.size, 0, 'an unusable event is not recorded');
  });

  it('ignores event types it does not act on', async () => {
    // charge.refunded and charge.dispute.* became supported in DS-37, so the
    // example here has to be a type nothing in the server reacts to.
    const outcome = await handleStripeEvent(paymentEvent('customer.created', { orderId: 'o1' }));
    assert.deepEqual(outcome, { handled: false, reason: 'unsupported' });
  });

  it('leaves the order awaiting payment when the payment fails', async () => {
    const order = seedUnpaid(10.0);
    const outcome = await handleStripeEvent(
      paymentEvent('payment_intent.payment_failed', { orderId: order.id })
    );

    assert.deepEqual(outcome, { handled: true, action: 'failed' });
    assert.equal(orders.get(order.id)!.status, 'PENDING_PAYMENT');
    assert.equal(orders.get(order.id)!.financialStatus, 'pending');
  });

  it('does not mark an order paid while the payment is still processing', async () => {
    const order = seedUnpaid(10.0);
    const outcome = await handleStripeEvent(
      paymentEvent('payment_intent.processing', { orderId: order.id })
    );

    assert.deepEqual(outcome, { handled: true, action: 'processing' });
    assert.equal(orders.get(order.id)!.status, 'PENDING_PAYMENT');
  });
});
