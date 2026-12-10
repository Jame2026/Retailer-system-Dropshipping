import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStorefrontQueryParams } from '../src/utils/storefrontQueryParams.js';

test('catalog query parser accepts supported filters and pagination', () => {
  const parsed = parseStorefrontQueryParams(new URLSearchParams('category=Phones&search=watch&tag=Trending&sortBy=price-desc&maxPrice=125&page=3&limit=24'));
  assert.deepEqual(parsed, { category: 'Phones', search: 'watch', tag: 'Trending', sortBy: 'price-desc', maxPrice: 125, page: 3, pageSize: 24 });
});

test('catalog query parser safely defaults invalid URL parameters', () => {
  const parsed = parseStorefrontQueryParams(new URLSearchParams('sortBy=DROP_TABLE&page=2.5&limit=999&maxPrice=0'));
  assert.deepEqual(parsed, { category: '', search: '', tag: '', sortBy: 'featured', maxPrice: 300, page: 1, pageSize: 12 });
});
