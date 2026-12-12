import test from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY_SHIPPING_INFO, normalizeShippingInfo, validateShippingInfo } from '../src/utils/shippingInfo.js';

 test('shipping normalization safely handles null, arrays, and primitive storage values', () => {
  assert.deepEqual(normalizeShippingInfo(null), EMPTY_SHIPPING_INFO);
  assert.deepEqual(normalizeShippingInfo(['bad']), EMPTY_SHIPPING_INFO);
  assert.deepEqual(normalizeShippingInfo('not an object'), EMPTY_SHIPPING_INFO);
});

test('shipping normalization drops non-string fields and unsupported country codes', () => {
  assert.deepEqual(normalizeShippingInfo({
    name: null, email: 42, phone: false, address1: { street: 'unsafe' },
    address2: 'Suite 2', city: 'Austin', province: 'TX', zip: '78701', countryCode: 'XX', extra: 'ignored',
  }), {
    ...EMPTY_SHIPPING_INFO, address2: 'Suite 2', city: 'Austin', province: 'TX', zip: '78701',
  });
});

test('shipping normalization preserves supported values and normalizes country code casing', () => {
  assert.deepEqual(normalizeShippingInfo({ name: 'Alex', email: 'alex@example.com', countryCode: 'ca' }), {
    ...EMPTY_SHIPPING_INFO, name: 'Alex', email: 'alex@example.com', countryCode: 'CA',
  });
});

test('shipping validation reports malformed stored fields instead of throwing', () => {
  assert.equal(validateShippingInfo({ name: null, email: 123 }), 'Please enter your full name.');
  assert.equal(validateShippingInfo({ name: 'Alex', email: 'not-an-email' }), 'Please enter a valid email address.');
});

test('shipping validation accepts a complete supported address', () => {
  assert.equal(validateShippingInfo({
    name: 'Alex Morgan', email: 'alex@example.com', address1: '742 Evergreen Terrace',
    city: 'Austin', province: 'TX', zip: '78701', countryCode: 'US',
  }), null);
});

test('shipping validation rejects non-US states under US and allows international provinces', () => {
  assert.match(validateShippingInfo({
    name: 'Alex Morgan', email: 'alex@example.com', address1: '742 Evergreen Terrace',
    city: 'Austin', province: 'BTB', zip: '78701', countryCode: 'US',
  }) || '', /valid US state/);

  assert.equal(validateShippingInfo({
    name: 'Alex Morgan', email: 'alex@example.com', address1: '10 Downing St',
    city: 'London', province: 'Greater London', zip: 'SW1A 1AA', countryCode: 'GB',
  }), null);
});