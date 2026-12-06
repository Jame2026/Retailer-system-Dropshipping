import { prisma } from '../database/client.js';
import { OrderStatus } from '@prisma/client';
import { CONSTANTS } from '../config/constants.js';

/** Admin order list: one page of orders plus status counts, revenue and average fulfillment time. */
export async function listOrders(params: { status?: OrderStatus | string; search?: string; page?: number; limit?: number }) {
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
