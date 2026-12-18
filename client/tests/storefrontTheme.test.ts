import test from 'node:test';
import assert from 'node:assert/strict';
import { isStorefrontPath } from '../src/theme/storefrontTheme.js';

test('storefront palette applies to customer pages', () => {
  for (const path of ['/', '/shop', '/shop/abc', '/user', '/account/login', '/policies/terms', '/checkout/return', '/no-such-page']) {
    assert.equal(isStorefrontPath(path), true, path);
  }
});

test('admin palette stays on staff pages', () => {
  for (const path of ['/admin', '/admin/orders/1', '/admin/login', '/login', '/profile']) {
    assert.equal(isStorefrontPath(path), false, path);
  }
});

test('staff prefixes match whole path segments only', () => {
  assert.equal(isStorefrontPath('/administrator-tips'), true);
  assert.equal(isStorefrontPath('/profiles'), true);
});
