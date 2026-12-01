import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { NotificationService } from '../services/notification.service.js';

describe('NotificationService Unit Tests', () => {
  test('synthesizes sorted notifications and respects readIds and lastReadAt', async () => {
    const tOld = new Date('2026-11-28T10:00:00.000Z');
    const tMid = new Date('2026-11-29T10:00:00.000Z');
    const tNew = new Date('2026-12-01T10:00:00.000Z');

    const fakeDb = {
      appSetting: {
        findMany: async () => [
          { key: 'notifications.lastReadAt.admin-1', value: tOld.toISOString() },
          {
            key: 'notifications.readIds.admin-1',
            value: JSON.stringify(['order:ord-mid:SHIPPED']),
          },
        ],
      },
      order: {
        findMany: async () => [
          {
            id: 'ord-new',
            orderNumber: '#2003',
            status: 'FAILED_BILLING',
            totalPrice: 79.5,
            shippingCity: 'Seattle',
            lastErrorReason: 'Insufficient wallet funds',
            createdAt: tNew,
            updatedAt: tNew,
          },
          {
            id: 'ord-mid',
            orderNumber: '#2002',
            status: 'SHIPPED',
            totalPrice: 40,
            shippingCity: 'Boston',
            lastErrorReason: null,
            createdAt: tMid,
            updatedAt: tMid,
          },
          {
            id: 'ord-old',
            orderNumber: '#2001',
            status: 'PENDING_HOLD',
            totalPrice: 25,
            shippingCity: 'Denver',
            lastErrorReason: null,
            createdAt: tOld,
            updatedAt: tOld,
          },
        ],
      },
      billingTransaction: { findMany: async () => [] },
      sourcingRequest: {
        findMany: async () => [
          {
            id: 'src-1',
            productUrl: 'https://cjdropshipping.com/item/123',
            createdAt: tMid,
          },
        ],
      },
    };

    const service = new NotificationService(fakeDb as any);
    const feed = await service.getNotifications('admin-1');

    assert.equal(feed.items.length, 4);
    assert.equal(feed.items[0].id, 'order:ord-new:FAILED_BILLING');
    assert.equal(feed.items[0].severity, 'error');
    assert.equal(feed.items[0].read, false);

    // Explicitly marked via readIds
    const midOrder = feed.items.find((i) => i.id === 'order:ord-mid:SHIPPED');
    assert.equal(midOrder?.read, true);

    // Covered by lastReadAt
    const oldOrder = feed.items.find((i) => i.id === 'order:ord-old:PENDING_HOLD');
    assert.equal(oldOrder?.read, true);

    assert.equal(feed.unreadCount, 2);
  });
});
