import { prisma } from '../database/client.js';
import { OrderStatus } from '@prisma/client';
import { orderService } from '../services/order.service.js';
import { logger } from '../utils/logger.js';

const HOLD_RELEASE_CONCURRENCY = 5;

async function releaseOrder(orderId: string, now: Date): Promise<boolean> {
  try {
    // The dispatcher claims the order (PENDING_HOLD -> PROCESSING) atomically, so a
    // customer cancel that lands first wins and this order is skipped.
    const result = await orderService.dispatchOrderToSupplier(orderId);
    if (result.status === OrderStatus.PENDING_HOLD || result.status === OrderStatus.CANCELLED) {
      return false;
    }
    if (!result.releasedAt) {
      await prisma.order.updateMany({ where: { id: orderId, releasedAt: null }, data: { releasedAt: now } });
    }
    return true;
  } catch (error: any) {
    logger.error({ orderId, error: error.message }, 'Failed releasing buffered order to supplier');
    return false;
  }
}

async function releaseInBatches(orderIds: string[], now: Date, start = 0): Promise<number> {
  if (start >= orderIds.length) return 0;
  const batch = orderIds.slice(start, start + HOLD_RELEASE_CONCURRENCY);
  const results = await Promise.all(batch.map((id) => releaseOrder(id, now)));
  const batchReleased = results.filter(Boolean).length;
  return batchReleased + (await releaseInBatches(orderIds, now, start + HOLD_RELEASE_CONCURRENCY));
}

export async function processHoldBufferQueue() {
  logger.info('Running hold buffer release worker...');

  const now = new Date();

  const eligibleOrders = await prisma.order.findMany({
    where: {
      status: OrderStatus.PENDING_HOLD,
      holdExpiresAt: {
        lte: now,
      },
    },
    take: 50,
  });

  if (eligibleOrders.length === 0) {
    logger.debug('No expired hold orders pending release');
    return { released: 0 };
  }

  logger.info({ count: eligibleOrders.length }, `Releasing ${eligibleOrders.length} orders to supplier`);

  const releasedCount = await releaseInBatches(
    eligibleOrders.map((order) => order.id),
    now
  );

  return { released: releasedCount };
}
