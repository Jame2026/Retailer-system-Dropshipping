import { prisma } from '../database/client.js';
import { OrderStatus } from '@prisma/client';
import { CONSTANTS } from '../config/constants.js';

/** Admin order list: one page of orders plus status counts, revenue, fulfillment metrics, and chart aggregates. */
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
    } else if (params.status === 'HOLD') {
      where.status = { in: [OrderStatus.PENDING_HOLD, OrderStatus.HOLD_EXPIRED] };
    } else if (params.status === 'ISSUES') {
      where.status = { in: [OrderStatus.FAILED_BILLING, OrderStatus.MANUAL_REVIEW] };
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

  const start15d = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000);
  const activeFilter = { status: { notIn: [OrderStatus.CANCELLED, OrderStatus.REFUNDED] } };

  const [orders, total, statusGroups, revAgg, dispatchedOrders, dailyOrderEvents, countryGroups] =
    await Promise.all([
      prisma.order.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' }, include: { items: true, fulfillments: true } }),
      prisma.order.count({ where }),
      prisma.order.groupBy({ by: ['status'], _count: { id: true } }),
      prisma.order.aggregate({ where: activeFilter, _sum: { totalPrice: true } }),
      prisma.order.findMany({
        where: { dispatchedAt: { not: null } },
        select: { orderCreatedAt: true, dispatchedAt: true, fulfillments: { select: { createdAt: true }, take: 1 } },
        take: 100,
        orderBy: { dispatchedAt: 'desc' },
      }),
      prisma.order.findMany({
        where: { createdAt: { gte: start15d }, ...activeFilter },
        select: { createdAt: true, totalPrice: true },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.order.groupBy({
        by: ['shippingCountryCode'],
        where: activeFilter,
        _count: { id: true },
        _sum: { totalPrice: true },
        orderBy: { _count: { id: 'desc' } },
        take: 5,
      }),
    ]);

  const countByStatus: Record<string, number> = {};
  let allCount = 0;
  for (const row of statusGroups) {
    countByStatus[row.status] = row._count.id;
    allCount += row._count.id;
  }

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
    dailyOrderEvents,
    countryStats: countryGroups.map((g) => ({
      code: g.shippingCountryCode || 'US',
      count: g._count.id,
      revenue: Number(g._sum.totalPrice || 0),
    })),
    counts: {
      ALL: allCount,
      PENDING_HOLD: countByStatus[OrderStatus.PENDING_HOLD] || 0,
      HOLD_EXPIRED: countByStatus[OrderStatus.HOLD_EXPIRED] || 0,
      PROCESSING:
        (countByStatus[OrderStatus.DISPATCHED_TO_SUPPLIER] || 0) +
        (countByStatus[OrderStatus.PROCESSING] || 0) +
        (countByStatus[OrderStatus.SUPPLIER_PROCESSING] || 0),
      SHIPPED: countByStatus[OrderStatus.SHIPPED] || 0,
      DELIVERED: countByStatus[OrderStatus.DELIVERED] || 0,
      FAILED_BILLING: countByStatus[OrderStatus.FAILED_BILLING] || 0,
      MANUAL_REVIEW: countByStatus[OrderStatus.MANUAL_REVIEW] || 0,
      CANCELLED: (countByStatus[OrderStatus.CANCELLED] || 0) + (countByStatus[OrderStatus.REFUNDED] || 0),
    },
  };
}
