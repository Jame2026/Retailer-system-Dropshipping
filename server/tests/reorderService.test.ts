import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ReorderService } from '../services/reorder.service.js';

describe('ReorderService Unit Tests', () => {
  test('aggregates previously ordered products with authoritative catalog pricing', async () => {
    const olderDate = new Date('2026-11-01T10:00:00.000Z');
    const newerDate = new Date('2026-11-15T10:00:00.000Z');

    const fakeDb = {
      order: {
        findMany: async () => [
          {
            id: 'order-2',
            orderNumber: 'STR-1002',
            createdAt: newerDate,
            items: [
              {
                externalProductId: 'cj-prod-1',
                externalVariantId: 'vid-blue',
                title: 'Old Watch Title',
                variantTitle: 'Blue',
                storeSku: 'SKU-WATCH-BLUE',
                quantity: 2,
                price: 19.99,
                skuMapping: null,
              },
            ],
          },
          {
            id: 'order-1',
            orderNumber: 'STR-1001',
            createdAt: olderDate,
            items: [
              {
                externalProductId: 'cj-prod-1',
                externalVariantId: 'vid-blue',
                title: 'Old Watch Title',
                variantTitle: 'Blue',
                storeSku: 'SKU-WATCH-BLUE',
                quantity: 1,
                price: 18.0,
                skuMapping: null,
              },
              {
                externalProductId: 'cj-prod-missing',
                externalVariantId: 'vid-custom',
                title: 'Custom Leather Belt',
                variantTitle: null,
                storeSku: 'SKU-BELT-1',
                quantity: 1,
                price: 25.0,
                skuMapping: { calculatedSellingPrice: 29.99 },
              },
            ],
          },
        ],
      },
    };

    const service = new ReorderService(fakeDb as any, async (idOrSku) => {
      if (idOrSku === 'cj-prod-1') {
        return {
          id: 'cj-prod-1',
          sku: 'SKU-WATCH',
          title: 'Chrono Minimalist Watch',
          price: 39.99,
          originalPrice: 59.99,
          image: 'https://cdn.example.com/watch.jpg',
          category: 'Jewelry & Watches',
          variants: [
            {
              vid: 'vid-blue',
              name: 'Midnight Blue',
              sku: 'SKU-WATCH-BLUE',
              price: 42.5,
              image: 'https://cdn.example.com/watch-blue.jpg',
            },
          ],
        };
      }
      return null;
    });

    const products = await service.getPreviouslyOrderedProducts('user-1', 'buyer@example.com');
    assert.equal(products.length, 2);

    assert.equal(products[0].id, 'cj-prod-1');
    assert.equal(products[0].title, 'Chrono Minimalist Watch');
    assert.equal(products[0].variantName, 'Midnight Blue');
    assert.equal(products[0].price, 42.5);
    assert.equal(products[0].image, 'https://cdn.example.com/watch-blue.jpg');
    assert.equal(products[0].timesOrdered, 2);
    assert.equal(products[0].totalQuantity, 3);
    assert.equal(products[0].lastOrderNumber, 'STR-1002');

    assert.equal(products[1].id, 'cj-prod-missing');
    assert.equal(products[1].price, 29.99);
    assert.ok(products[1].image.startsWith('https://'));
  });

  test('enforces ownership on buildReorderItems for non-staff customers', async () => {
    const fakeDb = {
      order: {
        findUnique: async () => ({
          id: 'order-99',
          orderNumber: 'STR-1099',
          customerId: 'owner-user',
          customerEmail: 'owner@example.com',
          items: [
            {
              externalProductId: 'cj-1',
              externalVariantId: 'vid-1',
              title: 'Backpack',
              variantTitle: 'Black',
              storeSku: 'SKU-BP',
              quantity: 1,
              price: 45,
              skuMapping: null,
            },
          ],
        }),
      },
    };

    const service = new ReorderService(fakeDb as any, async () => null);

    await assert.rejects(
      () => service.buildReorderItems('order-99', 'other-user', 'other@example.com', 'customer'),
      (err: Error & { statusCode?: number }) => err.statusCode === 403
    );

    const allowed = await service.buildReorderItems(
      'order-99',
      'owner-user',
      'owner@example.com',
      'customer'
    );
    assert.equal(allowed.orderNumber, 'STR-1099');
    assert.equal(allowed.items.length, 1);
    assert.equal(allowed.items[0].price, 45);
  });
});
