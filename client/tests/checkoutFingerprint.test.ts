import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCheckoutFingerprint } from '../src/utils/checkoutFingerprint.js';

const shipping = {
  name: 'Alex Morgan', email: 'Alex@example.com', phone: '+1 555 0100',
  address1: '742 Evergreen Terrace', address2: 'Apt 4B', city: 'Austin',
  province: 'TX', zip: '78701', countryCode: 'US',
};
const cart = [
  { id: 'product-b', sku: 'SKU-B', variantId: 'blue', quantity: 2 },
  { id: 'product-a', sku: 'SKU-A', variantId: null, quantity: 1 },
];

test('checkout fingerprint is stable when cart lines are reordered and email case changes', () => {
  const first = buildCheckoutFingerprint(cart, shipping, 'customer-1');
  const second = buildCheckoutFingerprint([...cart].reverse(), { ...shipping, email: ' alex@EXAMPLE.com ' }, 'customer-1');
  assert.equal(first, second);
});

test('checkout fingerprint changes when cart quantity or selected variant changes', () => {
  const original = buildCheckoutFingerprint(cart, shipping, 'customer-1');
  assert.notEqual(original, buildCheckoutFingerprint([{ ...cart[0], quantity: 3 }, cart[1]], shipping, 'customer-1'));
  assert.notEqual(original, buildCheckoutFingerprint([{ ...cart[0], variantId: 'red' }, cart[1]], shipping, 'customer-1'));
});

test('checkout fingerprint changes when shipping address or customer changes', () => {
  const original = buildCheckoutFingerprint(cart, shipping, 'customer-1');
  assert.notEqual(original, buildCheckoutFingerprint(cart, { ...shipping, city: 'Dallas' }, 'customer-1'));
  assert.notEqual(original, buildCheckoutFingerprint(cart, shipping, 'customer-2'));
});

test('checkout fingerprint changes when the server price quote changes', () => {
  const quote = {
    currency: 'USD', subtotal: 40, shipping: 4.99, total: 44.99,
    lines: [
      { sku: 'SKU-A', variantId: null, quantity: 1, unitPrice: 40, lineTotal: 40 },
    ],
  };
  const original = buildCheckoutFingerprint(cart, shipping, 'customer-1', quote);
  const repriced = buildCheckoutFingerprint(cart, shipping, 'customer-1', { ...quote, subtotal: 42, total: 46.99, lines: [{ ...quote.lines[0], unitPrice: 42, lineTotal: 42 }] });
  assert.notEqual(original, repriced);
});
