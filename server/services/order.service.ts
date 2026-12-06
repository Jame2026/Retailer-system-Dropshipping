import { prisma } from '../database/client.js';
import { OrderStatus, SupplierType } from '@prisma/client';
import { CONSTANTS } from '../config/constants.js';
import { cjOrder } from '../integrations/cj/cj.order.js';
import { logger } from '../utils/logger.js';
import { orderDispatcher } from './order.dispatcher.js';
import { ingestStoreOrder } from './order.ingest.js';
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

  async getOrders(params: { status?: OrderStatus | string; search?: string; page?: number; limit?: number }) {
    const page = params.page || 1;
    const limit = params.limit || CONSTANTS.DEFAULT_PAGE_LIMIT;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (params.status) {
      if (params.status === 'PROCESSING' || params.status === 'DISPATCHED_TO_SUPPLIER') {
        where.status = {
          in: [OrderStatus.DISPATCHED_TO_SUPPLIER, OrderStatus.PROCESSING, OrderStatus.SUPPLIER_PROCESSING],
        };
      } else {
        where.status = params.status as OrderStatus;
      }
    }

    if (params.search) {
      const q = params.search.trim();
      where.OR = [
        { orderNumber: { contains: q, mode: 'insensitive' } },
        { customerEmail: { contains: q, mode: 'insensitive' } },
        { shippingName: { contains: q, mode: 'insensitive' } },
        { supplierOrderId: { contains: q, mode: 'insensitive' } },
        { items: { some: { OR: [{ storeSku: { contains: q, mode: 'insensitive' } }, { title: { contains: q, mode: 'insensitive' } }] } } },
      ];
    }

    const [orders, total, allCount, pendingHold, processing, shipped, failedBilling, manualReview, cancelled, revAgg, dispatchedOrders] =
      await Promise.all([
        prisma.order.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' }, include: { items: true, fulfillments: true } }),
        prisma.order.count({ where }),
        prisma.order.count(),
        prisma.order.count({ where: { status: OrderStatus.PENDING_HOLD } }),
        prisma.order.count({ where: { status: { in: [OrderStatus.DISPATCHED_TO_SUPPLIER, OrderStatus.PROCESSING, OrderStatus.SUPPLIER_PROCESSING] } } }),
        prisma.order.count({ where: { status: OrderStatus.SHIPPED } }),
        prisma.order.count({ where: { status: OrderStatus.FAILED_BILLING } }),
        prisma.order.count({ where: { status: OrderStatus.MANUAL_REVIEW } }),
        prisma.order.count({ where: { status: OrderStatus.CANCELLED } }),
        prisma.order.aggregate({ _sum: { totalPrice: true } }),
        prisma.order.findMany({
          where: { dispatchedAt: { not: null } },
          select: { orderCreatedAt: true, dispatchedAt: true, fulfillments: { select: { createdAt: true }, take: 1 } },
          take: 100,
          orderBy: { dispatchedAt: 'desc' },
        }),
      ]);

    const deltas = dispatchedOrders
      .map((o) => {
        const end = o.fulfillments[0]?.createdAt || o.dispatchedAt!;
        const start = o.fulfillments[0]?.createdAt && o.dispatchedAt ? o.dispatchedAt : o.orderCreatedAt;
        return Math.max(0, (end.getTime() - start.getTime()) / 3_600_000);
      })
      .filter((h) => Number.isFinite(h));
    const avgFulfillmentHours = deltas.length > 0 ? Number((deltas.reduce((a, b) => a + b, 0) / deltas.length).toFixed(1)) : 0;

    return {
      orders,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
      totalRevenue: Number(revAgg._sum.totalPrice || 0),
      avgFulfillmentHours,
      counts: {
        ALL: allCount,
        PENDING_HOLD: pendingHold,
        PROCESSING: processing,
        SHIPPED: shipped,
        FAILED_BILLING: failedBilling,
        MANUAL_REVIEW: manualReview,
        CANCELLED: cancelled,
      },
    };
  }
}

export const orderService = new OrderService();

