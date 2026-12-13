import { prisma } from '../database/client.js';
import { OrderStatus } from '@prisma/client';
import { orderService } from '../services/order.service.js';
import { CONSTANTS } from '../config/constants.js';
import { logger } from '../utils/logger.js';

const RETRY_DELAY_MS = 1500;

async function retryOrder(orderId: string): Promise<boolean> {
  try {
    const updated = await orderService.dispatchOrderToSupplier(orderId);
    return updated.status === OrderStatus.DISPATCHED_TO_SUPPLIER;
  } catch (error: any) {
    logger.error({ orderId, error: error.message }, 'Retry billing attempt failed');
    return false;
  }
}

async function retryWithDelay(orderIds: string[], index = 0): Promise<number> {
  if (index >= orderIds.length) return 0;
  const succeeded = await retryOrder(orderIds[index]);
  if (index < orderIds.length - 1) {
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
  }
  return (succeeded ? 1 : 0) + (await retryWithDelay(orderIds, index + 1));
}

export async function runRetryBillingJob() {
  logger.info('Executing failed billing retry job...');

  const failedOrders = await prisma.order.findMany({
    where: {
      status: OrderStatus.FAILED_BILLING,
      retryCount: {
        lt: CONSTANTS.MAX_RETRY_ATTEMPTS,
      },
    },
    take: 20,
  });

  if (failedOrders.length === 0) {
    logger.debug('No orders currently stuck in FAILED_BILLING');
    return { retried: 0 };
  }

  logger.info({ count: failedOrders.length }, `Attempting retry for ${failedOrders.length} failed billing orders`);

  const retrySuccessCount = await retryWithDelay(failedOrders.map((order) => order.id));

  return { attempted: failedOrders.length, success: retrySuccessCount };
}
