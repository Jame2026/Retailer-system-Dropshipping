import test from 'node:test';
import assert from 'node:assert/strict';
import { findReorderMatch, matchesCustomerOrderStatus, parseCustomerOrders, resolveCustomerRedirect } from '../src/utils/customerPortal.js';

test('customer sign-in redirects only to safe same-origin storefront paths', () => {
  assert.equal(resolveCustomerRedirect('/shop?category=home#featured'), '/shop?category=home#featured');
  assert.equal(resolveCustomerRedirect('https://attacker.example'), '/user');
  assert.equal(resolveCustomerRedirect('//attacker.example/path'), '/user');
  assert.equal(resolveCustomerRedirect('/admin/orders'), '/user');
  assert.equal(resolveCustomerRedirect('/\\attacker.example'), '/user');
  assert.equal(resolveCustomerRedirect(null), '/user');
});

test('buy-again matching never falls back to an unrelated item index', () => {
  const items = [{ title: 'Other', sku: 'OTHER' }, { title: 'Target', sku: 'SKU-1', variantId: 'VAR-1' }];
  assert.equal(findReorderMatch(items, { title: 'Old title', storeSku: 'SKU-1' }), items[1]);
  assert.equal(findReorderMatch(items, { title: 'Missing', storeSku: 'MISSING' }), undefined);
  assert.equal(findReorderMatch(items, { title: 'Target', externalVariantId: 'WRONG' }), undefined);
  assert.equal(findReorderMatch(items, { title: 'Target' }), items[1]);
});

test('customer order response accepts an empty list and rejects malformed data', () => {
  assert.deepEqual(parseCustomerOrders({ orders: [] }), []);
  assert.throws(() => parseCustomerOrders({}), /orders response was invalid/i);
  assert.throws(() => parseCustomerOrders({ orders: [{ id: '1', status: 'SHIPPED', items: [], fulfillments: [] }] }), /invalid order data/i);
});

test('customer order status filters include attention and refund states', () => {
  assert.equal(matchesCustomerOrderStatus('FAILED_BILLING', 'NEEDS_ATTENTION'), true);
  assert.equal(matchesCustomerOrderStatus('MANUAL_REVIEW', 'NEEDS_ATTENTION'), true);
  assert.equal(matchesCustomerOrderStatus('REFUNDED', 'NEEDS_ATTENTION'), false);
  assert.equal(matchesCustomerOrderStatus('REFUNDED', 'REFUNDED'), true);
  assert.equal(matchesCustomerOrderStatus('SHIPPED', 'IN_PROGRESS'), false);
});