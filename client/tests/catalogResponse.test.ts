import test from 'node:test';
import assert from 'node:assert/strict';
import { assertStorefrontMetaResponse, assertStorefrontProductsResponse } from '../src/utils/catalogResponse.js';

test('catalog response validation accepts a real empty product result', () => {
  assert.doesNotThrow(() => assertStorefrontProductsResponse({ items: [], total: 0, page: 1, limit: 12, totalPages: 1 }));
});

test('catalog response validation rejects missing or malformed product data', () => {
  assert.throws(() => assertStorefrontProductsResponse(undefined), /catalog response was invalid/i);
  assert.throws(() => assertStorefrontProductsResponse({ items: null }), /catalog response was invalid/i);
});

test('category metadata validation accepts empty category and brand arrays', () => {
  assert.doesNotThrow(() => assertStorefrontMetaResponse({ categories: [], brands: [], totalProducts: 0 }));
});

test('category metadata validation rejects missing or malformed metadata', () => {
  assert.throws(() => assertStorefrontMetaResponse(null), /category response was invalid/i);
  assert.throws(() => assertStorefrontMetaResponse({ categories: [] }), /category response was invalid/i);
});
