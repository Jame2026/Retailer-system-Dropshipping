import test from 'node:test';
import assert from 'node:assert/strict';
import type { ProductVariantOption } from '../src/components/storefront/ProductCard.js';
import { isAttributeChoiceInStock } from '../src/utils/variantAttributes.js';

const variants: ProductVariantOption[] = [
  { vid: 'red-s', name: 'Red / S', sku: 'RED-S', price: 10, color: 'Red', size: 'S', inventory: 0 },
  { vid: 'red-m', name: 'Red / M', sku: 'RED-M', price: 10, color: 'Red', size: 'M', inventory: 5 },
  { vid: 'blue-s', name: 'Blue / S', sku: 'BLUE-S', price: 10, color: 'Blue', size: 'S', inventory: 0 },
  { vid: 'blue-m', name: 'Blue / M', sku: 'BLUE-M', price: 10, color: 'Blue', size: 'M', inventory: 3 },
];

test('variant selector disables combinations with no available stock', () => {
  assert.equal(isAttributeChoiceInStock(variants, variants[1], 'Size', 'S'), false);
  assert.equal(isAttributeChoiceInStock(variants, variants[1], 'Size', 'M'), true);
  assert.equal(isAttributeChoiceInStock(variants, variants[1], 'Color', 'Blue'), true);
});

test('variant selector treats missing inventory as unknown rather than sold out', () => {
  const unknownStock: ProductVariantOption[] = [{ vid: 'unknown', name: 'Unknown', sku: 'UNKNOWN', price: 10, color: 'Black' }];
  assert.equal(isAttributeChoiceInStock(unknownStock, null, 'Color', 'Black'), true);
});
