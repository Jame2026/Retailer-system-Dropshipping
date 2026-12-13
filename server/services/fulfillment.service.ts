import { FulfillmentStatus, OrderStatus, Prisma, SupplierType } from '@prisma/client';
import { prisma } from '../database/client.js';
import { cjOrder } from '../integrations/cj/cj.order.js';
import type { CJTrackingInfo } from '../types/supplier.types.js';
import { logger } from '../utils/logger.js';
import { transitionOrder } from './order.stateMachine.js';

type DispatchedOrderWithFulfillments = Prisma.OrderGetPayload<{ include: { fulfillments: true } }>;

async function upsertFulfillmentRecord(
  order: DispatchedOrderWithFulfillments,
  trackingInfo: CJTrackingInfo
): Promise<void> {
  const existing = order.fulfillments.find((f) => f.trackingNumber === trackingInfo.trackingNumber);
  const trackingCompany = trackingInfo.logisticName || 'USPS';

  if (existing) {
    await prisma.fulfillment.update({
      where: { id: existing.id },
      data: { trackingCompany, status: FulfillmentStatus.IN_TRANSIT },
    });
    return;
  }

  await prisma.fulfillment.create({
    data: {
      orderId: order.id,
      supplierType: order.supplierType || SupplierType.CJ,
      trackingNumber: trackingInfo.trackingNumber,
      trackingCompany,
      trackingUrl: `https://tools.usps.com/go/TrackConfirmAction?tLabels=${trackingInfo.trackingNumber}`,
      status: FulfillmentStatus.IN_TRANSIT,
    },
  });
}

async function syncOrderTracking(order: DispatchedOrderWithFulfillments): Promise<boolean> {
  if (!order.supplierOrderId || order.supplierType !== SupplierType.CJ) return false;

  const trackingInfo = await cjOrder.getTrackingInfo(order.supplierOrderId);
  if (!trackingInfo?.trackingNumber) return false;

  await upsertFulfillmentRecord(order, trackingInfo);

  const moved = await transitionOrder(order.id, OrderStatus.SHIPPED);
  if (!moved.ok) {
    logger.warn(
      { orderId: order.id, current: moved.current },
      'Tracking found but order could not move to SHIPPED'
    );
  }

  logger.info(
    { orderId: order.id, trackingNumber: trackingInfo.trackingNumber },
    'Synced CJ tracking number and marked order as SHIPPED'
  );
  return true;
}

async function trySyncOrderTracking(order: DispatchedOrderWithFulfillments): Promise<boolean> {
  try {
    return await syncOrderTracking(order);
  } catch (error) {
    logger.error(
      { orderId: order.id, error: (error as Error).message },
      'Error syncing tracking for order'
    );
    return false;
  }
}

export class FulfillmentService {
  async syncPendingFulfillments() {
    logger.info('Running supplier tracking sync cycle...');

    const dispatchedOrders = await prisma.order.findMany({
      where: {
        status: {
          in: [OrderStatus.DISPATCHED_TO_SUPPLIER, OrderStatus.SUPPLIER_PROCESSING],
        },
        supplierOrderId: { not: null },
      },
      include: { fulfillments: true },
    });

    const results = await Promise.all(dispatchedOrders.map(trySyncOrderTracking));
    const syncCount = results.filter(Boolean).length;

    return { processed: dispatchedOrders.length, synced: syncCount };
  }
}

export const fulfillmentService = new FulfillmentService();
