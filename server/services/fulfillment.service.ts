import { prisma } from '../database/client.js';
import { FulfillmentStatus, OrderStatus, SupplierType } from '@prisma/client';
import { cjOrder } from '../integrations/cj/cj.order.js';
import { zendropClient } from '../integrations/zendrop/zendrop.client.js';
import { logger } from '../utils/logger.js';
import { transitionOrder } from './order.stateMachine.js';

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

    let syncCount = 0;

    for (const order of dispatchedOrders) {
      if (!order.supplierOrderId) continue;

      try {
        let trackingInfo = null;

        if (order.supplierType === SupplierType.CJ) {
          trackingInfo = await cjOrder.getTrackingInfo(order.supplierOrderId);
        } else if (order.supplierType === SupplierType.ZENDROP) {
          trackingInfo = await zendropClient.getTrackingInfo(order.supplierOrderId);
        }

        if (trackingInfo && trackingInfo.trackingNumber) {
          const existingFulfillment = order.fulfillments.find(
            (f) => f.trackingNumber === trackingInfo!.trackingNumber
          );

          if (existingFulfillment) {
            await prisma.fulfillment.update({
              where: { id: existingFulfillment.id },
              data: {
                trackingCompany: trackingInfo.logisticName || 'USPS',
                status: FulfillmentStatus.IN_TRANSIT,
              },
            });
          } else {
            await prisma.fulfillment.create({
              data: {
                orderId: order.id,
                supplierType: order.supplierType || SupplierType.CJ,
                trackingNumber: trackingInfo.trackingNumber,
                trackingCompany: trackingInfo.logisticName || 'USPS',
                trackingUrl: `https://tools.usps.com/go/TrackConfirmAction?tLabels=${trackingInfo.trackingNumber}`,
                status: FulfillmentStatus.IN_TRANSIT,
              },
            });
          }

          const moved = await transitionOrder(order.id, OrderStatus.SHIPPED);
          if (!moved.ok) {
            logger.warn({ orderId: order.id, current: moved.current }, 'Tracking found but order could not move to SHIPPED');
          }

          syncCount++;
          logger.info(
            { orderId: order.id, trackingNumber: trackingInfo.trackingNumber },
            'Synced CJ tracking number and marked order as SHIPPED'
          );
        }
      } catch (error: any) {
        logger.error(
          { orderId: order.id, error: error.message },
          'Error syncing tracking for order'
        );
      }
    }

    return { processed: dispatchedOrders.length, synced: syncCount };
  }
}

export const fulfillmentService = new FulfillmentService();
