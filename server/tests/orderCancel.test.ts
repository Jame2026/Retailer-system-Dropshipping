import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakes, orders, resetStore, seedOrder } from './helpers/fakeOrderStore.js';

let orderService: typeof import('../services/order.service.js')['orderService'];
let cjCancel: () => Promise<any>;
let cancelCalls = 0;

before(async () => {
  await installFakes();
  const { cjOrder } = await import('../integrations/cj/cj.order.js');
  cjOrder.cancelOrder = async () => {
    cancelCalls++;
    return cjCancel();
  };
  ({ orderService } = await import('../services/order.service.js'));
});

beforeEach(() => {
  resetStore();
  cancelCalls = 0;
  cjCancel = async () => ({ result: true });
});

describe('cancelOrder', () => {
  it('customer cancel only works during the hold', async () => {
    const o = seedOrder({ status: 'PROCESSING' });
    await assert.rejects(orderService.cancelOrder(o.id, 'x', { from: ['PENDING_HOLD'] }), { statusCode: 409 });
    assert.equal(orders.get(o.id)!.status, 'PROCESSING');
  });

  it('cannot cancel while a dispatch is in flight', async () => {
    const o = seedOrder({ status: 'PROCESSING', dispatchLockedAt: new Date() });
    await assert.rejects(orderService.cancelOrder(o.id), { statusCode: 409 });
    assert.equal(orders.get(o.id)!.status, 'PROCESSING');
  });

  it('keeps the order open when CJ refuses the cancel', async () => {
    cjCancel = async () => ({ result: false, message: 'already shipped' });
    const o = seedOrder({ status: 'DISPATCHED_TO_SUPPLIER', supplierType: 'CJ', supplierOrderId: 'CJ1' });
    await assert.rejects(orderService.cancelOrder(o.id), { statusCode: 502 });
    assert.equal(orders.get(o.id)!.status, 'DISPATCHED_TO_SUPPLIER');
  });

  it('cancels at CJ first, then locally', async () => {
    const o = seedOrder({ status: 'DISPATCHED_TO_SUPPLIER', supplierType: 'CJ', supplierOrderId: 'CJ1' });
    const r = await orderService.cancelOrder(o.id, 'customer asked');
    assert.equal(cancelCalls, 1);
    assert.equal(r!.status, 'CANCELLED');
    assert.ok(orders.get(o.id)!.cancelledAt instanceof Date);
  });

  it('refuses to cancel a shipped order', async () => {
    const o = seedOrder({ status: 'SHIPPED' });
    await assert.rejects(orderService.cancelOrder(o.id), { statusCode: 409 });
  });
});

describe('SET_MANUAL_REVIEW', () => {
  it('refuses a fresh in-flight dispatch', async () => {
    const o = seedOrder({ status: 'PROCESSING', dispatchLockedAt: new Date() });
    await assert.rejects(orderService.manualOverride(o.id, 'SET_MANUAL_REVIEW'), { statusCode: 409 });
  });

  it('frees a crashed dispatch and warns to check the supplier', async () => {
    const o = seedOrder({ status: 'PROCESSING', dispatchLockedAt: new Date(Date.now() - 60 * 60 * 1000) });
    const r: any = await orderService.manualOverride(o.id, 'SET_MANUAL_REVIEW');
    assert.equal(r.status, 'MANUAL_REVIEW');
    assert.equal(orders.get(o.id)!.dispatchLockedAt, null);
    assert.match(orders.get(o.id)!.manualReviewNotes, /check the supplier/);
  });
});
