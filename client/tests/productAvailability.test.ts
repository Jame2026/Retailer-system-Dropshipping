import test from 'node:test';
import assert from 'node:assert/strict';
import { areAllVariantsOutOfStock, isVariantOutOfStock } from '../src/utils/productAvailability.js';

test('all-variant stock check blocks only when every known variant is sold out', () => {
  assert.equal(areAllVariantsOutOfStock([{ inventory: 0 }, { inventory: -1 }]), true);
  assert.equal(areAllVariantsOutOfStock([{ inventory: 0 }, { inventory: 2 }]), false);
  assert.equal(areAllVariantsOutOfStock([{ inventory: 0 }, {}]), false);
  assert.equal(areAllVariantsOutOfStock([]), false);
});

test('missing or null inventory is treated as unknown, not out of stock', () => {
  assert.equal(isVariantOutOfStock({ inventory: null }), false);
  assert.equal(isVariantOutOfStock({}), false);
  assert.equal(isVariantOutOfStock({ inventory: 0 }), true);
});
