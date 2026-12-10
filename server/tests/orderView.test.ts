import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { toCustomerOrder } from '../utils/orderView.js';

const fullOrder = {
  id: 'o1',
  orderNumber: 'ORD-1001',
  externalOrderId: 'store:ORD-1001',
  customerId: 'u1',
  customerEmail: 'buyer@example.com',
  shippingName: 'Sam Buyer',
  shippingCity: 'Austin',
  totalPrice: 68.49,
  status: 'SHIPPED',
  supplierType: 'CJ',
  supplierOrderId: 'CJ-998',
  supplierOrderNumber: 'CJN-1',
  supplierTotalCost: 21.4,
  retryCount: 2,
  lastErrorReason: 'balance low',
  manualReviewNotes: 'check address',
  dispatchLockedAt: new Date(),
  futureInternalColumn: 'secret',
  billingTransactions: [{ amount: 21.4 }],
  items: [
    {
      id: 'i1',
      title: 'Lamp',
      storeSku: 'LAMP-1',
      quantity: 2,
      price: 31.75,
      skuMapping: { primaryCostPrice: 9.5, markupMultiplier: 2.5, backupSupplier: 'ZENDROP' },
    },
  ],
  fulfillments: [
    { id: 'f1', trackingNumber: 'TN123', trackingCompany: 'USPS', status: 'PENDING', externalFulfillmentId: 'x', trackingSynced: true },
  ],
};

describe('toCustomerOrder', () => {
  const view = toCustomerOrder(fullOrder);

  it('keeps what the customer needs', () => {
    assert.equal(view.orderNumber, 'ORD-1001');
    assert.equal(view.status, 'SHIPPED');
    assert.equal(view.totalPrice, 68.49);
    assert.equal(view.items[0].title, 'Lamp');
    assert.equal(view.fulfillments[0].trackingNumber, 'TN123');
  });

  it('never exposes supplier cost, notes or internal ids', () => {
    for (const key of [
      'supplierType', 'supplierOrderId', 'supplierOrderNumber', 'supplierTotalCost',
      'retryCount', 'lastErrorReason', 'manualReviewNotes', 'dispatchLockedAt',
      'externalOrderId', 'customerId', 'billingTransactions',
    ]) {
      assert.equal(key in view, false, `${key} leaked`);
    }
  });

  it('hides the SKU mapping (our cost and markup) on every item', () => {
    assert.equal('skuMapping' in view.items[0], false);
  });

  it('hides a column that is added to the database later', () => {
    assert.equal('futureInternalColumn' in view, false);
  });

  it('hides supplier fields on fulfillments', () => {
    assert.equal('externalFulfillmentId' in view.fulfillments[0], false);
    assert.equal('trackingSynced' in view.fulfillments[0], false);
  });

  it('works when items and fulfillments were not loaded', () => {
    const slim = toCustomerOrder({ id: 'o2', status: 'CANCELLED', supplierTotalCost: 5 });
    assert.deepEqual(slim, { id: 'o2', status: 'CANCELLED' });
  });
});