import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakes, orders, resetStore, seedOrder } from './helpers/fakeOrderStore.js';

type CheckoutModule = typeof import('../services/order.checkout.js');
type StateMachineModule = typeof import('../services/order.stateMachine.js');

let markOrderPaid: CheckoutModule['markOrderPaid'];
let sm: StateMachineModule;

/** An order as the storefront checkout leaves it: priced by the server, unpaid. */
function seedUnpaidOrder(totalPrice: number, extra: Record<string, any> = {}) {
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

before(async () => {
  await installFakes();
  const checkout = await import('../services/order.checkout.js');
  markOrderPaid = checkout.markOrderPaid;
  sm = await import('../services/order.stateMachine.js');
});

beforeEach(() => resetStore());

describe('An unpaid order cannot be fulfilled (DS-14)', () => {
  it('does not list PENDING_PAYMENT as dispatchable', () => {
    assert.ok(
      !sm.DISPATCHABLE_STATUSES.includes('PENDING_PAYMENT' as any),
      'an unpaid order must never be dispatchable'
    );
  });

  it('allows PENDING_PAYMENT only to the hold buffer, manual review or cancellation', () => {
    assert.ok(sm.canTransition('PENDING_PAYMENT' as any, 'PENDING_HOLD' as any));
    assert.ok(sm.canTransition('PENDING_PAYMENT' as any, 'MANUAL_REVIEW' as any));
    assert.ok(sm.canTransition('PENDING_PAYMENT' as any, 'CANCELLED' as any));

    for (const forbidden of ['PROCESSING', 'DISPATCHED_TO_SUPPLIER', 'SHIPPED', 'DELIVERED']) {
      assert.ok(
        !sm.canTransition('PENDING_PAYMENT' as any, forbidden as any),
        `PENDING_PAYMENT must not reach ${forbidden} directly`
      );
    }
  });

  it('refuses to claim an unpaid order for dispatch', async () => {
    const order = seedUnpaidOrder(42.0);
    const claim = await sm.claimDispatch(order.id);
    assert.equal(claim, null);
    assert.equal(orders.get(order.id)!.status, 'PENDING_PAYMENT');
  });
});

describe('markOrderPaid is the only way an order becomes paid (DS-14)', () => {
  it('releases an exactly-paid order into the hold buffer', async () => {
    const order = seedUnpaidOrder(29.99);
    const before = Date.now();

    const result = await markOrderPaid(order.id, {
      amountCents: 2999,
      currency: 'usd',
      reference: 'pi_test_1',
    });

    assert.equal(result.ok, true);
    const row = orders.get(order.id)!;
    assert.equal(row.status, 'PENDING_HOLD');
    assert.equal(row.financialStatus, 'paid');
    assert.equal(row.paidAmountCents, 2999);
    assert.ok(row.paidAt instanceof Date);
    // The hold buffer is restamped from the moment of payment, not from checkout.
    assert.ok(row.holdExpiresAt.getTime() >= before);
  });

  it('sends an underpaid order to manual review rather than shipping it', async () => {
    const order = seedUnpaidOrder(29.99);

    const result = await markOrderPaid(order.id, { amountCents: 1, currency: 'USD' });

    assert.equal(result.ok, false);
    assert.equal(result.reason, 'amount_mismatch');
    const row = orders.get(order.id)!;
    assert.equal(row.status, 'MANUAL_REVIEW');
    assert.notEqual(row.financialStatus, 'paid');
    assert.match(row.manualReviewNotes, /Payment mismatch/);
  });

  it('sends an overpaid order to manual review too', async () => {
    const order = seedUnpaidOrder(10);
    const result = await markOrderPaid(order.id, { amountCents: 5000, currency: 'USD' });

    assert.equal(result.ok, false);
    assert.equal(orders.get(order.id)!.status, 'MANUAL_REVIEW');
  });

  it('refuses a payment in the wrong currency', async () => {
    const order = seedUnpaidOrder(29.99);
    const result = await markOrderPaid(order.id, { amountCents: 2999, currency: 'EUR' });

    assert.equal(result.ok, false);
    assert.equal(result.reason, 'amount_mismatch');
    assert.equal(orders.get(order.id)!.status, 'MANUAL_REVIEW');
  });

  it('ignores a duplicate confirmation instead of paying twice', async () => {
    const order = seedUnpaidOrder(15.5);

    const first = await markOrderPaid(order.id, { amountCents: 1550, currency: 'USD' });
    const second = await markOrderPaid(order.id, { amountCents: 1550, currency: 'USD' });

    assert.equal(first.ok, true);
    assert.equal(second.ok, false);
    assert.equal(second.reason, 'not_awaiting_payment');
    assert.equal(orders.get(order.id)!.status, 'PENDING_HOLD');
  });

  it('will not re-pay an order that has already shipped', async () => {
    const order = seedOrder({ status: 'SHIPPED', financialStatus: 'paid', currency: 'USD', totalPrice: 20 });

    const result = await markOrderPaid(order.id, { amountCents: 2000, currency: 'USD' });

    assert.equal(result.ok, false);
    assert.equal(result.reason, 'not_awaiting_payment');
    assert.equal(orders.get(order.id)!.status, 'SHIPPED');
  });

  it('compares the amount in cents, so a float total does not cause a false mismatch', async () => {
    // 0.1 + 0.2 === 0.30000000000000004; the order total is stored as 70.7.
    const order = seedUnpaidOrder(70.7);
    const result = await markOrderPaid(order.id, { amountCents: 7070, currency: 'USD' });
    assert.equal(result.ok, true);
  });
});
