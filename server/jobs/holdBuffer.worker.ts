import { prisma } from '../database/client.js';
import { OrderStatus } from '@prisma/client';
import { orderService } from '../services/order.service.js';
import { logger } from '../utils/logger.js';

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

  let releasedCount = 0;

  for (const order of eligibleOrders) {
    try {
      // The dispatcher claims the order (PENDING_HOLD -> PROCESSING) atomically, so a
      // customer cancel that lands first wins and this order is skipped.
      const result = await orderService.dispatchOrderToSupplier(order.id);
      if (result.status === OrderStatus.PENDING_HOLD || result.status === OrderStatus.CANCELLED) continue;
      if (!result.releasedAt) {
        await prisma.order.updateMany({ where: { id: order.id, releasedAt: null }, data: { releasedAt: now } });
      }
      releasedCount++;
    } catch (error: any) {
      logger.error({ orderId: order.id, error: error.message }, 'Failed releasing buffered order to supplier');
    }
  }

  return { released: releasedCount };
}
