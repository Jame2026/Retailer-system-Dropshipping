import { prisma } from '../database/client.js';
import { isStaffRole } from '../middleware/authAdmin.js';
import { catalogService } from './catalog.service.js';
import {
  ReorderCartItem,
  PreviouslyOrderedProduct,
  StoredOrderItemInput,
  CatalogLookupFn,
  MAX_CATALOG_LOOKUPS,
  createHttpError,
  getLookupId,
  fetchCatalogMap,
  resolveItemSnapshot,
} from './reorder.helpers.js';

export type { ReorderCartItem, PreviouslyOrderedProduct };

// ── Reorder Service ──

export class ReorderService {
  constructor(
    private readonly db: { order: typeof prisma.order } = prisma,
    private readonly catalogLookup: CatalogLookupFn = (id) =>
      catalogService.getStorefrontProductById(id)
  ) {}

  async getPreviouslyOrderedProducts(
    userId: string,
    email: string
  ): Promise<PreviouslyOrderedProduct[]> {
    const orders = await this.db.order.findMany({
      where: {
        OR: [
          { customerId: userId },
          { customerEmail: { equals: email, mode: 'insensitive' } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        orderNumber: true,
        createdAt: true,
        items: {
          include: { skuMapping: { select: { calculatedSellingPrice: true } } },
        },
      },
    });

    const grouped = new Map<
      string,
      {
        item: StoredOrderItemInput;
        lastOrderedAt: string;
        lastOrderNumber: string;
        orderIds: Set<string>;
        totalQuantity: number;
      }
    >();

    for (const order of orders) {
      for (const item of order.items) {
        const key = `${getLookupId(item)}:${item.externalVariantId || item.storeSku}`;
        const existing = grouped.get(key);
        if (!existing) {
          grouped.set(key, {
            item,
            lastOrderedAt: order.createdAt.toISOString(),
            lastOrderNumber: order.orderNumber,
            orderIds: new Set([order.id]),
            totalQuantity: item.quantity,
          });
        } else {
          existing.orderIds.add(order.id);
          existing.totalQuantity += item.quantity;
        }
      }
    }

    const entries = Array.from(grouped.values()).slice(0, MAX_CATALOG_LOOKUPS);
    const catalogMap = await fetchCatalogMap(
      entries.map((e) => e.item),
      this.catalogLookup
    );

    return entries.map((entry) => {
      const resolved = resolveItemSnapshot(entry.item, catalogMap);
      return {
        id: resolved.id,
        sku: resolved.sku,
        variantId: resolved.variantId,
        variantName: resolved.variantName,
        title: resolved.title,
        price: resolved.price,
        originalPrice: resolved.originalPrice,
        image: resolved.image,
        category: resolved.category || 'General',
        lastOrderedAt: entry.lastOrderedAt,
        lastOrderNumber: entry.lastOrderNumber,
        timesOrdered: entry.orderIds.size,
        totalQuantity: entry.totalQuantity,
      };
    });
  }

  async buildReorderItems(
    orderId: string,
    userId: string,
    email: string,
    role?: string
  ): Promise<{ orderId: string; orderNumber: string; items: ReorderCartItem[] }> {
    const order = await this.db.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: { skuMapping: { select: { calculatedSellingPrice: true } } },
        },
      },
    });

    if (!order) {
      throw createHttpError('Order not found', 404);
    }

    const isOwner =
      order.customerId === userId ||
      order.customerEmail.toLowerCase() === email.toLowerCase();

    if (!isStaffRole(role) && !isOwner) {
      throw createHttpError('You do not have permission to reorder this order', 403);
    }

    if (!order.items.length) {
      throw createHttpError('Order has no items to reorder', 400);
    }

    const catalogMap = await fetchCatalogMap(order.items, this.catalogLookup);
    const items = order.items.map((item) => resolveItemSnapshot(item, catalogMap));

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      items,
    };
  }
}

export const reorderService = new ReorderService();
