import { prisma } from '../database/client.js';
import { OrderStatus, SupplierType } from '@prisma/client';
import { cjOrder } from '../integrations/cj/cj.order.js';
import { logger } from '../utils/logger.js';
import { orderDispatcher } from './order.dispatcher.js';
import { ingestStoreOrder } from './order.ingest.js';
import { listOrders } from './order.query.js';
import { isDispatchLockStale, transitionOrder } from './order.stateMachine.js';

function httpError(statusCode: number, message: string) {
  return Object.assign(new Error(message), { statusCode });
}

export class OrderService {
  async createStoreOrder(payload: Parameters<typeof ingestStoreOrder>[0]) {
    return ingestStoreOrder(payload);
  }

  /**
   * Cancel an order. `from` narrows which statuses may be cancelled (customers:
   * only PENDING_HOLD). An order that is mid-dispatch cannot be cancelled, and
   * an order already at CJ is only cancelled locally once CJ accepts the cancel.
   */
  async cancelOrder(orderId: string, reason?: string, opts: { from?: OrderStatus[] } = {}) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      logger.warn({ orderId }, 'Cancellation requested for unknown order');
      return null;
    }
    if (order.dispatchLockedAt) {
      throw httpError(409, 'Order is being sent to the supplier right now. Try again in a minute.');
    }
    if (opts.from && !opts.from.includes(order.status)) {
      throw httpError(409, `Order cannot be cancelled while ${order.status}`);
    }
    if (order.supplierOrderId && order.supplierType === SupplierType.CJ) {
      const res = await cjOrder.cancelOrder(order.supplierOrderId).catch((err: Error) => ({ result: false, message: err.message }));
      if (!res?.result) {
        logger.error({ orderId: order.id, res }, 'CJ did not accept the cancellation');
        throw httpError(502, `CJ did not accept the cancellation: ${res?.message || 'unknown error'}`);
      }
    }

    const result = await transitionOrder(order.id, OrderStatus.CANCELLED, {
      from: opts.from,
      data: { cancelledAt: new Date(), manualReviewNotes: reason || 'Cancelled' },
    });
    if (!result.ok) {
      throw httpError(409, `Order cannot be cancelled while ${result.current ?? 'missing'}`);
    }
    return result.order;
  }

  async dispatchOrderToSupplier(orderId: string, forceSupplier?: SupplierType) {
    return orderDispatcher.dispatchOrderToSupplier(orderId, forceSupplier);
  }

  async manualOverride(orderId: string, action: string, targetSupplier?: SupplierType, notes?: string) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new Error('Order not found');

    switch (action) {
      case 'RELEASE_NOW':
      case 'RETRY_DISPATCH':
      case 'SWITCH_SUPPLIER':
        return await this.dispatchOrderToSupplier(orderId, targetSupplier);
      case 'CANCEL':
        return await this.cancelOrder(order.id, notes);
      case 'SET_MANUAL_REVIEW': {
        // An order mid-dispatch can only be flagged once its lock is stale (the dispatch crashed).
        if (order.dispatchLockedAt && !isDispatchLockStale(order.dispatchLockedAt)) {
          throw httpError(409, 'Order is being sent to the supplier right now. Try again in a minute.');
        }
        const result = await transitionOrder(orderId, OrderStatus.MANUAL_REVIEW, {
          where: { dispatchLockedAt: order.dispatchLockedAt },
          data: {
            dispatchLockedAt: null,
            manualReviewNotes: order.dispatchLockedAt
              ? `${notes || 'Flagged for manual review by admin'} (a dispatch crashed: check the supplier before retrying)`
              : notes || 'Flagged for manual review by admin',
          },
        });
        if (!result.ok && result.current !== OrderStatus.MANUAL_REVIEW) {
          throw httpError(409, `Order cannot move to manual review while ${result.current ?? 'missing'}`);
        }
        return result.order;
      }
      default:
        throw new Error(`Unsupported action: ${action}`);
    }
  }

  async syncCjOrderStatus(orderId: string) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { fulfillments: true, items: { include: { skuMapping: true } } },
    });
    if (!order || !order.supplierOrderId || order.supplierType !== SupplierType.CJ) {
      return order;
    }

    const detail = await cjOrder.getOrderDetail(order.supplierOrderId);
    if (!detail) return order;

    let target: OrderStatus | null = null;
    if (detail.trackNumber) {
      target = OrderStatus.SHIPPED;
      const existingFulfillment = order.fulfillments.find((f) => f.trackingNumber === detail.trackNumber);
      if (!existingFulfillment) {
        await prisma.fulfillment.create({
          data: {
            orderId: order.id,
            supplierType: SupplierType.CJ,
            trackingNumber: detail.trackNumber,
            trackingCompany: detail.logisticName || 'USPS',
            status: detail.orderStatus || 'IN_TRANSIT',
            trackingSynced: false,
          },
        });
      }
    } else if (detail.orderStatus === 'IN_PROCESS' || detail.orderStatus === 'PROCESSING') {
      target = OrderStatus.SUPPLIER_PROCESSING;
    }

    if (target && target !== order.status) {
      const result = await transitionOrder(order.id, target);
      if (!result.ok) {
        logger.warn({ orderId: order.id, from: result.current, to: target }, 'Ignored CJ status that would move the order backwards');
      }
    }

    return prisma.order.findUnique({
      where: { id: order.id },
      include: { fulfillments: true, items: { include: { skuMapping: true } } },
    });
  }

  async updateOrderAddress(orderId: string, address: {
    shippingName: string;
    shippingAddress1: string;
    shippingAddress2?: string | null;
    shippingCity: string;
    shippingProvince: string;
    shippingZip: string;
    customerPhone?: string | null;
  }) {
    return prisma.order.update({
      where: { id: orderId },
      data: {
        shippingName: address.shippingName,
        shippingAddress1: address.shippingAddress1,
        shippingAddress2: address.shippingAddress2 || null,
        shippingCity: address.shippingCity,
        shippingProvince: address.shippingProvince,
        shippingZip: address.shippingZip,
        customerPhone: address.customerPhone || null,
      },
    });
  }

  async getOrders(params: Parameters<typeof listOrders>[0]) {
    return listOrders(params);
  }
}

export const orderService = new OrderService();

