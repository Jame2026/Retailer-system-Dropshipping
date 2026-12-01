import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseCjVariantAttributes,
  parseVariantInventory,
} from '../integrations/cj/cj.variant.parser.js';

describe('CJ Variant Parser Unit Tests', () => {
  test('parses Color and Size from Chinese productKeySet and variantKey', () => {
    const parsed = parseCjVariantAttributes(
      {
        variantKey: 'White-S',
        variantNameEn: "Women's V-neck Shirt White S",
      },
      ['颜色', '尺码'],
      "Women's V-neck Shirt"
    );

    assert.equal(parsed.color, 'White');
    assert.equal(parsed.size, 'S');
    assert.deepEqual(parsed.attributes, { Color: 'White', Size: 'S' });
    assert.equal(parsed.variantName, 'White / S');
  });

  test('handles multi-word and hyphenated color names cleanly', () => {
    const parsed = parseCjVariantAttributes(
      { variantKey: 'Sky-Blue-XL' },
      ['Color', 'Size'],
      'Summer Hoodie'
    );

    assert.equal(parsed.color, 'Sky Blue');
    assert.equal(parsed.size, 'XL');
    assert.equal(parsed.variantName, 'Sky Blue / XL');
  });

  test('strips long product title prefix when variantKey is missing', () => {
    const parsed = parseCjVariantAttributes(
      { variantNameEn: 'Minimalist Leather Tote Bag Coffee' },
      [],
      'Minimalist Leather Tote Bag'
    );

    assert.equal(parsed.variantName, 'Coffee');
  });

  test('preserves zero stock instead of falling back to 100', () => {
    assert.equal(parseVariantInventory({ inventoryNum: 0 }), 0);
    assert.equal(parseVariantInventory({ inventoryNum: null, inventory: 12 }), 12);
    assert.equal(parseVariantInventory({ inventoryNum: null }), 100);
  });
});
