import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeStoreLineItem } from '../utils/orderIngest.js';
describe('normalizeStoreLineItem', () => {
  it('preserves complete supplier and storefront line item data', () => {
    assert.deepEqual(normalizeStoreLineItem({ id: 12, product_id: 34, variant_id: 56, title: 'Wireless Charger', variant_title: 'Black', sku: 'CHARGER-BLK', quantity: 2, price: '19.95' }), { externalLineItemId: '12', externalProductId: '34', externalVariantId: '56', title: 'Wireless Charger', variantTitle: 'Black', storeSku: 'CHARGER-BLK', quantity: 2, price: 19.95 });
  });
  it('uses product name when title is absent and rejects stringified undefined ids', () => {
    const item = normalizeStoreLineItem({ id: 'line-7', product_id: 'product-3', variant_id: 'undefined', name: 'Fitness Watch', sku: 'WATCH-01', quantity: 1, price: 67.66 });
    assert.equal(item.title, 'Fitness Watch'); assert.equal(item.externalVariantId, 'product-3');
  });
  it('provides safe required-field fallbacks for incomplete external payloads', () => {
    const item = normalizeStoreLineItem({ id: 'line-8', title: 'null', variant_id: null, sku: null, quantity: 0, price: 'not-a-price' });
    assert.equal(item.externalVariantId, 'line-8'); assert.equal(item.title, 'UNMAPPED-line-8'); assert.equal(item.storeSku, 'UNMAPPED-line-8'); assert.equal(item.quantity, 1); assert.equal(item.price, 0);
  });
  it('uses the provided name before falling back to an SKU', () => {
    const item = normalizeStoreLineItem({ id: 'line-9', name: 'Desk Lamp', sku: 'LAMP-01', quantity: 1, price: 10 });
    assert.equal(item.title, 'Desk Lamp');
  });
});