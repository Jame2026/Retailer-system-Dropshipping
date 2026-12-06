import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakes, orders, resetStore, seedMapping, seedOrder } from './helpers/fakeOrderStore.js';

let dispatcher: typeof import('../services/order.dispatcher.js');
let cjCalls: any[] = [];
let cjCreate: (payload: any) => Promise<any>;
let variants: Array<{ vid: string; variantSku: string }> = [];
let zendropCalls: any[] = [];

before(async () => {
  await installFakes();
  const { cjOrder } = await import('../integrations/cj/cj.order.js');
  const { cjClient } = await import('../integrations/cj/cj.client.js');
  const { cjProductService } = await import('../integrations/cj/cj.product.js');
  const { zendropClient } = await import('../integrations/zendrop/zendrop.client.js');
  cjOrder.createOrder = async (payload: any) => {
    cjCalls.push(payload);
    return cjCreate(payload);
  };
  cjClient.request = (async () => ({ data: null })) as any; // no VID lookup hit, stock unknown
  cjProductService.getProductDetail = (async () => ({ variants })) as any;
  zendropClient.createOrder = (async (p: any) => {
    zendropCalls.push(p);
    return { success: true, order_id: 'ZD-1', total: 9 };
  }) as any;
  dispatcher = await import('../services/order.dispatcher.js');
});

beforeEach(() => {
  resetStore();
  cjCalls = [];
  zendropCalls = [];
  variants = [];
  cjCreate = async () => {
    await new Promise((r) => setTimeout(r, 5));
    return { result: true, data: { orderId: 'CJ-ORDER-1', orderAmount: 7 } };
  };
});

const dispatch = (id: string, force?: any) => dispatcher.orderDispatcher.dispatchOrderToSupplier(id, force);

describe('pickCjVariant', () => {
  const vs = [
    { vid: 'V-RED', variantSku: 'CJ-SHIRT-RED' },
    { vid: 'V-BLUE', variantSku: 'CJ-SHIRT-BLUE' },
  ];
  it('matches the mapped supplier SKU exactly', () => {
    assert.equal(dispatcher.pickCjVariant(vs, { supplierSku: 'CJ-SHIRT-BLUE', storeSku: 'S' }), 'V-BLUE');
  });
  it('returns null instead of guessing the first variant', () => {
    assert.equal(dispatcher.pickCjVariant(vs, { supplierSku: 'CJ-SHIRT', storeSku: 'S' }), null);
  });
  it('only trusts a store variant id that belongs to this product', () => {
    assert.equal(dispatcher.pickCjVariant(vs, { supplierSku: 'X', storeSku: 'S', externalVariantId: 'V-RED' }), 'V-RED');
    assert.equal(dispatcher.pickCjVariant(vs, { supplierSku: 'X', storeSku: 'S', externalVariantId: 'V-OTHER' }), null);
  });
  it('accepts a product with a single variant', () => {
    assert.equal(dispatcher.pickCjVariant([vs[0]], { supplierSku: 'X', storeSku: 'S' }), 'V-RED');
  });
});

describe('dispatch blocks wrong items', () => {
  it('sends an unmapped SKU to manual review without calling CJ', async () => {
    const o = seedOrder({}, [{ storeSku: 'NOT-MAPPED', quantity: 1 }]);
    const r = await dispatch(o.id);
    assert.equal(r.status, 'MANUAL_REVIEW');
    assert.match(r.lastErrorReason!, /Unmapped SKU: NOT-MAPPED/);
    assert.equal(cjCalls.length, 0);
    assert.equal(orders.get(o.id)!.dispatchLockedAt, null);
  });

  it('does not use an inactive mapping', async () => {
    seedMapping('SKU-1', { isActive: false });
    const o = seedOrder();
    assert.equal((await dispatch(o.id)).status, 'MANUAL_REVIEW');
    assert.equal(cjCalls.length, 0);
  });

  it('blocks when no CJ variant matches exactly', async () => {
    seedMapping('SKU-1');
    variants = [
      { vid: 'V1', variantSku: 'OTHER-1' },
      { vid: 'V2', variantSku: 'OTHER-2' },
    ];
    const o = seedOrder();
    const r = await dispatch(o.id);
    assert.equal(r.status, 'MANUAL_REVIEW');
    assert.match(r.lastErrorReason!, /No exact CJ variant match/);
    assert.equal(cjCalls.length, 0);
  });

  it('blocks a forced supplier the SKU has no mapping for', async () => {
    seedMapping('SKU-1', { primarySupplierVid: 'V1' });
    const o = seedOrder({ status: 'FAILED_BILLING' });
    const r = await dispatch(o.id, 'ZENDROP');
    assert.equal(r.status, 'MANUAL_REVIEW');
    assert.equal(zendropCalls.length, 0);
  });

  it('sends the exact mapped variant id', async () => {
    seedMapping('SKU-1');
    variants = [
      { vid: 'V1', variantSku: 'OTHER' },
      { vid: 'V2', variantSku: 'CJ-SKU-1' },
    ];
    const o = seedOrder({}, [{ storeSku: 'SKU-1', quantity: 2 }]);
    const r = await dispatch(o.id);
    assert.equal(r.status, 'DISPATCHED_TO_SUPPLIER');
    assert.deepEqual(cjCalls[0].products, [{ vid: 'V2', quantity: 2 }]);
    assert.equal(orders.get(o.id)!.supplierOrderId, 'CJ-ORDER-1');
    assert.equal(orders.get(o.id)!.dispatchLockedAt, null);
  });
});

describe('dispatch never double-orders', () => {
  it('two concurrent dispatches create one CJ order', async () => {
    seedMapping('SKU-1', { primarySupplierVid: 'V1' });
    const o = seedOrder();
    await Promise.all([dispatch(o.id), dispatch(o.id), dispatch(o.id)]);
    assert.equal(cjCalls.length, 1);
    assert.equal(orders.get(o.id)!.status, 'DISPATCHED_TO_SUPPLIER');
  });

  it('a retry after success does nothing', async () => {
    seedMapping('SKU-1', { primarySupplierVid: 'V1' });
    const o = seedOrder();
    await dispatch(o.id);
    await dispatch(o.id);
    assert.equal(cjCalls.length, 1);
  });

  it('a timeout after sending goes to manual review with a warning and is not auto-retried', async () => {
    seedMapping('SKU-1', { primarySupplierVid: 'V1' });
    cjCreate = async () => {
      throw new Error('CJ API Error on /shopping/order/createOrderV2: timeout of 30000ms exceeded');
    };
    const o = seedOrder();
    const r = await dispatch(o.id);
    assert.equal(r.status, 'MANUAL_REVIEW');
    assert.match(r.lastErrorReason!, /may have gone through/);
    assert.equal(r.retryCount, 1);
  });

  it('a CJ balance rejection goes to FAILED_BILLING for the retry job', async () => {
    seedMapping('SKU-1', { primarySupplierVid: 'V1' });
    cjCreate = async () => ({ result: false, message: 'Insufficient balance' });
    const o = seedOrder();
    const r = await dispatch(o.id);
    assert.equal(r.status, 'FAILED_BILLING');
    assert.equal(orders.get(o.id)!.dispatchLockedAt, null);
  });

  it('a rejection that still carries a CJ order id records it so it is never re-sent', async () => {
    seedMapping('SKU-1', { primarySupplierVid: 'V1' });
    cjCreate = async () => ({ result: false, message: 'Insufficient balance', data: { orderId: 'CJ-UNPAID' } });
    const o = seedOrder();
    const r = await dispatch(o.id);
    assert.equal(r.status, 'MANUAL_REVIEW');
    assert.equal(orders.get(o.id)!.supplierOrderId, 'CJ-UNPAID');
    await dispatch(o.id);
    assert.equal(cjCalls.length, 1);
  });

  it('skips an order a customer cancelled first', async () => {
    seedMapping('SKU-1', { primarySupplierVid: 'V1' });
    const o = seedOrder({ status: 'CANCELLED' });
    const r = await dispatch(o.id);
    assert.equal(r.status, 'CANCELLED');
    assert.equal(cjCalls.length, 0);
  });
});
