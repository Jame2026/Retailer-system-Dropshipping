import { OrderStatus } from '@prisma/client';
import { prisma } from '../database/client.js';
import { logger } from '../utils/logger.js';
import { transitionOrder } from './order.stateMachine.js';

const CJ_STATUS_MAP: Record<string, OrderStatus> = {
  CREATED: OrderStatus.SUPPLIER_PROCESSING,
  IN_CART: OrderStatus.SUPPLIER_PROCESSING,
  UNPAID: OrderStatus.SUPPLIER_PROCESSING,
  UNSHIPPED: OrderStatus.SUPPLIER_PROCESSING,
  IN_PROCESS: OrderStatus.SUPPLIER_PROCESSING,
  PROCESSING: OrderStatus.SUPPLIER_PROCESSING,
  SHIPPED: OrderStatus.SHIPPED,
  DELIVERED: OrderStatus.DELIVERED,
  CANCELLED: OrderStatus.CANCELLED,
};

async function upsertCjTracking(orderId: string, existingId: string | undefined, trackingNum: string, logisticName: string) {
  await prisma.fulfillment.upsert({
    where: { id: existingId || 'no-id' },
    create: {
      orderId,
      supplierType: 'CJ',
      trackingNumber: trackingNum,
      trackingCompany: logisticName,
      trackingUrl: `https://tools.usps.com/go/TrackConfirmAction?tLabels=${trackingNum}`,
      status: 'IN_TRANSIT',
    },
    update: {
      trackingNumber: trackingNum,
      trackingCompany: logisticName,
      status: 'IN_TRANSIT',
    },
  });
}

/** Apply a supplier-reported status through the state machine; out-of-order or backwards events are ignored. */
async function moveOrder(orderId: string, current: OrderStatus, to: OrderStatus, data: Record<string, unknown> = {}) {
  if (current === to) return;
  // Skipped while a dispatch holds the lock; the tracking sync job reconciles later.
  const result = await transitionOrder(orderId, to, { data });
  if (!result.ok) {
    logger.warn({ orderId, from: result.current, to }, 'Ignored CJ webhook status change that the order state does not allow');
  }
}

export class WebhookService {
  async handleLogisticEvent(params: Record<string, any>) {
    const orderIdOrNum = params.orderId || params.storeOrderNumbers?.[0];
    const trackingNum = params.trackingNumber;
    const logisticName = params.logisticName || 'USPS';
    if (!orderIdOrNum || !trackingNum) return;

    const order = await prisma.order.findFirst({
      where: { OR: [{ supplierOrderId: orderIdOrNum }, { orderNumber: orderIdOrNum }] },
      include: { fulfillments: true },
    });
    if (!order) return;

    await upsertCjTracking(order.id, order.fulfillments[0]?.id, trackingNum, logisticName);
    await moveOrder(order.id, order.status, OrderStatus.SHIPPED);
    logger.info({ orderId: order.id, trackingNum }, 'Updated order from CJ LOGISTIC webhook');
  }

  async handleOrderEvent(params: Record<string, any>) {
    const orderNum = params.orderNumber ? String(params.orderNumber) : undefined;
    const cjOrderId = params.cjOrderId ? String(params.cjOrderId) : undefined;
    const rawStatus = params.orderStatus ? String(params.orderStatus).toUpperCase() : '';
    const trackNumber = params.trackNumber ? String(params.trackNumber) : undefined;

    const filters = [
      ...(cjOrderId ? [{ supplierOrderId: cjOrderId }] : []),
      ...(orderNum ? [{ orderNumber: orderNum }] : []),
    ];
    if (filters.length === 0) return;

    const order = await prisma.order.findFirst({
      where: { OR: filters },
      include: { fulfillments: true },
    });
    if (!order) {
      logger.warn({ orderNum, cjOrderId, rawStatus }, 'CJ ORDER webhook received for unknown order');
      return;
    }

    if (trackNumber) {
      await upsertCjTracking(order.id, order.fulfillments[0]?.id, trackNumber, params.logisticName || 'USPS');
    }

    if (cjOrderId && !order.supplierOrderId) {
      await prisma.order.updateMany({ where: { id: order.id, supplierOrderId: null }, data: { supplierOrderId: cjOrderId } });
    }

    const mappedStatus = trackNumber ? OrderStatus.SHIPPED : CJ_STATUS_MAP[rawStatus];
    if (mappedStatus) {
      await moveOrder(
        order.id,
        order.status,
        mappedStatus,
        mappedStatus === OrderStatus.CANCELLED ? { cancelledAt: new Date() } : {}
      );
    }
    logger.info({ orderId: order.id, rawStatus, mappedStatus, trackNumber }, 'Updated order from CJ ORDER webhook');
  }
}

export const webhookService = new WebhookService();
