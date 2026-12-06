import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakes, orders, resetStore, seedOrder } from './helpers/fakeOrderStore.js';
import { OrderStatus as S } from '@prisma/client';

let sm: typeof import('../services/order.stateMachine.js');

before(async () => {
  await installFakes();
  sm = await import('../services/order.stateMachine.js');
});
beforeEach(resetStore);

describe('order transition table', () => {
  it('covers every status', () => {
    assert.deepEqual(Object.keys(sm.ORDER_TRANSITIONS).sort(), Object.values(S).sort());
  });

  it('never moves a finished order back into fulfilment', () => {
    for (const done of [S.DELIVERED, S.CANCELLED, S.REFUNDED]) {
      for (const back of [S.PENDING_HOLD, S.PROCESSING, S.DISPATCHED_TO_SUPPLIER, S.SUPPLIER_PROCESSING, S.SHIPPED]) {
        assert.equal(sm.canTransition(done, back), false, `${done} -> ${back}`);
      }
    }
    assert.deepEqual(sm.ORDER_TRANSITIONS[S.REFUNDED], []);
  });

  it('does not let a shipped order go back to processing at the supplier', () => {
    assert.equal(sm.canTransition(S.SHIPPED, S.SUPPLIER_PROCESSING), false);
    assert.equal(sm.canTransition(S.SHIPPED, S.DISPATCHED_TO_SUPPLIER), false);
  });

  it('only reaches DISPATCHED_TO_SUPPLIER from PROCESSING, so every dispatch goes through the lock', () => {
    assert.deepEqual(sm.sourcesFor(S.DISPATCHED_TO_SUPPLIER), [S.PROCESSING]);
  });
});

describe('transitionOrder', () => {
  it('applies a legal change with its extra data', async () => {
    const o = seedOrder({ status: S.DISPATCHED_TO_SUPPLIER });
    const r = await sm.transitionOrder(o.id, S.SHIPPED, { data: { lastErrorReason: 'x' } });
    assert.equal(r.ok, true);
    assert.equal(orders.get(o.id)!.status, S.SHIPPED);
    assert.equal(orders.get(o.id)!.lastErrorReason, 'x');
  });

  it('refuses an illegal change and leaves the row alone', async () => {
    const o = seedOrder({ status: S.CANCELLED });
    const r = await sm.transitionOrder(o.id, S.SHIPPED);
    assert.equal(r.ok, false);
    assert.equal(r.ok === false && r.current, S.CANCELLED);
    assert.equal(orders.get(o.id)!.status, S.CANCELLED);
  });

  it('honours a narrower `from` list (customer cancel only from PENDING_HOLD)', async () => {
    const o = seedOrder({ status: S.FAILED_BILLING });
    const r = await sm.transitionOrder(o.id, S.CANCELLED, { from: [S.PENDING_HOLD] });
    assert.equal(r.ok, false);
    assert.equal(orders.get(o.id)!.status, S.FAILED_BILLING);
  });

  it('cannot touch an order a dispatch is holding', async () => {
    const o = seedOrder({ status: S.PROCESSING, dispatchLockedAt: new Date() });
    const r = await sm.transitionOrder(o.id, S.CANCELLED);
    assert.equal(r.ok, false);
    assert.equal(orders.get(o.id)!.status, S.PROCESSING);
  });
});

describe('dispatch lock', () => {
  it('lets exactly one of two concurrent claims win', async () => {
    const o = seedOrder({ status: S.PENDING_HOLD });
    const [a, b] = await Promise.all([sm.claimDispatch(o.id), sm.claimDispatch(o.id)]);
    assert.equal([a, b].filter(Boolean).length, 1);
    assert.equal(orders.get(o.id)!.status, S.PROCESSING);
    assert.ok(orders.get(o.id)!.dispatchLockedAt instanceof Date);
  });

  it('refuses orders already sent to a supplier, even if their status says otherwise', async () => {
    const o = seedOrder({ status: S.MANUAL_REVIEW, supplierOrderId: 'CJ123' });
    assert.equal(await sm.claimDispatch(o.id), null);
  });

  it('refuses shipped or cancelled orders', async () => {
    for (const status of [S.DISPATCHED_TO_SUPPLIER, S.SHIPPED, S.CANCELLED, S.DELIVERED]) {
      const o = seedOrder({ status });
      assert.equal(await sm.claimDispatch(o.id), null, status);
    }
  });

  it('only the lock owner can finish, and finishing releases the lock', async () => {
    const o = seedOrder({ status: S.FAILED_BILLING });
    const claim = await sm.claimDispatch(o.id);
    assert.ok(claim);
    const wrong = await sm.finishDispatch(o.id, new Date(claim.lockedAt.getTime() + 1), S.DISPATCHED_TO_SUPPLIER);
    assert.equal(wrong.ok, false);
    const right = await sm.finishDispatch(o.id, claim.lockedAt, S.DISPATCHED_TO_SUPPLIER, { supplierOrderId: 'CJ1' });
    assert.equal(right.ok, true);
    assert.equal(orders.get(o.id)!.dispatchLockedAt, null);
    assert.equal(orders.get(o.id)!.supplierOrderId, 'CJ1');
  });

  it('treats a lock as stale only after the timeout', () => {
    const now = new Date();
    assert.equal(sm.isDispatchLockStale(new Date(now.getTime() - 1000), now), false);
    assert.equal(sm.isDispatchLockStale(new Date(now.getTime() - sm.DISPATCH_LOCK_STALE_MS - 1), now), true);
    assert.equal(sm.isDispatchLockStale(null, now), false);
  });
});
