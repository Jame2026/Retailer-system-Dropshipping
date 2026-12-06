import { prisma } from '../database/client.js';
import { Order, OrderItem, OrderStatus, SupplierType } from '@prisma/client';
import { mappingService } from './mapping.service.js';
import { claimDispatch, finishDispatch } from './order.stateMachine.js';
import { cjOrder } from '../integrations/cj/cj.order.js';
import { cjProductService } from '../integrations/cj/cj.product.js';
import { cjClient } from '../integrations/cj/cj.client.js';
import { zendropClient } from '../integrations/zendrop/zendrop.client.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export interface PlannedLine {
  item: OrderItem;
  sku: string;
  vid?: string;
}

type Plan = { supplier: SupplierType; lines: PlannedLine[] } | { blocked: string };
type FinishData = Parameters<typeof finishDispatch>[3];

/**
 * Pick the CJ variant for an order line, or null when there is no single exact
 * match. Never falls back to the first variant: a wrong guess ships the wrong item.
 */
export function pickCjVariant(
  variants: ReadonlyArray<{ vid: string; variantSku?: string | null }>,
  want: { supplierSku: string; storeSku: string; externalVariantId?: string | null }
): string | null {
  const keys = new Set([want.supplierSku, want.storeSku].filter(Boolean));
  const matches = variants.filter((v) => keys.has(v.vid) || (v.variantSku ? keys.has(v.variantSku) : false));
  const vids = new Set(matches.map((v) => v.vid));
  if (vids.size === 1) return [...vids][0];
  if (vids.size > 1) return null;

  // A variant id from the store order is only trusted if it belongs to the mapped product.
  if (want.externalVariantId) {
    const own = variants.find((v) => v.vid === want.externalVariantId);
    if (own) return own.vid;
  }
  // A product with exactly one variant is unambiguous.
  return variants.length === 1 ? variants[0].vid : null;
}

const BILLING_WORDS = ['balance', 'payment', 'insufficient fund'];
const isBillingMessage = (msg: string) => BILLING_WORDS.some((w) => msg.toLowerCase().includes(w));

export class OrderDispatcher {
  async dispatchOrderToSupplier(orderId: string, forceSupplier?: SupplierType): Promise<Order> {
    const existing = await prisma.order.findUnique({ where: { id: orderId } });
    if (!existing) throw new Error(`Order ${orderId} not found`);

    const claim = await claimDispatch(orderId);
    if (!claim) {
      logger.info(
        { orderId, status: existing.status, supplierOrderId: existing.supplierOrderId, locked: !!existing.dispatchLockedAt },
        'Order not dispatchable right now (already sent, in flight, or wrong status), skipping'
      );
      return (await prisma.order.findUnique({ where: { id: orderId } })) ?? existing;
    }
    const { lockedAt } = claim;

    const finish = async (to: OrderStatus, data: FinishData = {}) => {
      const result = await finishDispatch(orderId, lockedAt, to, data);
      if (!result.ok) {
        logger.error({ orderId, to, current: result.current }, 'Lost the dispatch lock before recording the outcome');
      }
      return result.order ?? existing;
    };
    const toReview = (reason: string) => {
      logger.warn({ orderId, reason }, 'Dispatch blocked, moved to MANUAL_REVIEW');
      return finish(OrderStatus.MANUAL_REVIEW, { lastErrorReason: reason });
    };

    const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order) throw new Error(`Order ${orderId} not found`);

    // 1. Pre-flight checks. Nothing has been sent yet, so every failure here is safe to retry later.
    let plan: Plan;
    try {
      plan = await this.planOrder(order.items, forceSupplier);
      if (!('blocked' in plan) && plan.supplier === SupplierType.CJ) {
        const stockProblem = await this.checkCjStock(plan.lines);
        if (stockProblem) plan = { blocked: stockProblem };
      }
    } catch (error: any) {
      plan = { blocked: `Dispatch pre-check failed: ${error.message}` };
    }
    if ('blocked' in plan) return toReview(plan.blocked);

    // 2. Supplier call. From here a thrown error means we do not know whether the supplier took the order.
    try {
      if (plan.supplier === SupplierType.CJ) {
        const res = await cjOrder.createOrder({
          orderNumber: order.orderNumber,
          shippingCountryCode: order.shippingCountryCode,
          shippingCountry: order.shippingCountry,
          shippingProvince: order.shippingProvince,
          shippingCity: order.shippingCity,
          shippingAddress: order.shippingAddress2
            ? `${order.shippingAddress1} ${order.shippingAddress2}`
            : order.shippingAddress1,
          shippingCustomerName: order.shippingName,
          shippingZip: order.shippingZip,
          shippingPhone: order.customerPhone || '+10000000000',
          email: order.customerEmail || 'customer@example.com',
          fromCountryCode: 'CN',
          logisticName: 'CJPacket Fast US',
          payType: 3,
          isSandbox: env.CJ_SANDBOX_MODE ? 1 : 0,
          products: plan.lines.map((l) => ({ vid: l.vid as string, quantity: l.item.quantity })),
        });

        if (res.result && res.data) {
          const supplierCost =
            res.data.orderAmount || (res.data.productAmount || 0) + (res.data.postageAmount || 0) || null;
          logger.info({ orderId, cjOrderId: res.data.orderId }, 'Order dispatched to CJ');
          return finish(OrderStatus.DISPATCHED_TO_SUPPLIER, {
            supplierType: SupplierType.CJ,
            supplierOrderId: res.data.orderId,
            supplierOrderNumber: res.data.orderNum || res.data.orderNumber || res.data.cjOrderCode,
            supplierTotalCost: supplierCost,
            dispatchedAt: new Date(),
            lastErrorReason: null,
          });
        }
        return this.recordRejection(finish, res.message || 'CJ API returned failure status', SupplierType.CJ, res.data?.orderId);
      }

      const res = await zendropClient.createOrder({
        order_id: order.orderNumber,
        shipping_address: {
          name: order.shippingName,
          address1: order.shippingAddress1,
          address2: order.shippingAddress2 || undefined,
          city: order.shippingCity,
          province: order.shippingProvince,
          zip: order.shippingZip,
          country: order.shippingCountryCode,
          phone: order.customerPhone || undefined,
        },
        line_items: plan.lines.map((l) => ({ sku: l.sku, quantity: l.item.quantity })),
      });
      if (res.success) {
        return finish(OrderStatus.DISPATCHED_TO_SUPPLIER, {
          supplierType: SupplierType.ZENDROP,
          supplierOrderId: res.order_id,
          supplierTotalCost: res.total,
          dispatchedAt: new Date(),
          lastErrorReason: null,
        });
      }
      return this.recordRejection(finish, res.error || 'Zendrop API returned error', SupplierType.ZENDROP);
    } catch (error: any) {
      const message = String(error?.message ?? error);
      logger.error({ orderId, error: message }, 'Supplier call failed without a clear answer');
      if (isBillingMessage(message)) {
        return finish(OrderStatus.FAILED_BILLING, { retryCount: { increment: 1 }, lastErrorReason: message });
      }
      return finish(OrderStatus.MANUAL_REVIEW, {
        retryCount: { increment: 1 },
        lastErrorReason:
          `Supplier call failed and may have gone through. Check ${plan.supplier} for order ` +
          `${order.orderNumber} before retrying. (${message})`,
      });
    }
  }

  /** The supplier answered and said no. */
  private recordRejection(
    finish: (to: OrderStatus, data?: FinishData) => Promise<Order>,
    message: string,
    supplier: SupplierType,
    supplierOrderId?: string | null
  ) {
    if (supplierOrderId) {
      // The supplier created the order but reported a problem: never send it again.
      return finish(OrderStatus.MANUAL_REVIEW, {
        supplierType: supplier,
        supplierOrderId,
        retryCount: { increment: 1 },
        lastErrorReason: `${supplier} created order ${supplierOrderId} but reported: ${message}`,
      });
    }
    return finish(isBillingMessage(message) ? OrderStatus.FAILED_BILLING : OrderStatus.MANUAL_REVIEW, {
      retryCount: { increment: 1 },
      lastErrorReason: message,
    });
  }

  /** Resolve every line to one supplier, an exact supplier SKU and (for CJ) an exact variant id. */
  async planOrder(items: OrderItem[], forceSupplier?: SupplierType): Promise<Plan> {
    if (items.length === 0) return { blocked: 'Order has no items' };

    const first = await mappingService.resolveSku(items[0].storeSku, forceSupplier);
    if (!first) {
      return { blocked: `Unmapped SKU: ${items[0].storeSku}${forceSupplier ? ` (no ${forceSupplier} mapping)` : ''}` };
    }
    const supplier = forceSupplier ?? first.supplier;
    if (supplier !== SupplierType.CJ && supplier !== SupplierType.ZENDROP) {
      return { blocked: `Supplier ${supplier} cannot be dispatched automatically` };
    }

    const lines: PlannedLine[] = [];
    for (const item of items) {
      const resolved = await mappingService.resolveSku(item.storeSku, supplier);
      if (!resolved) return { blocked: `Unmapped SKU: ${item.storeSku} (no ${supplier} mapping)` };

      const line: PlannedLine = { item, sku: resolved.supplierSku };
      if (supplier === SupplierType.CJ) {
        const vid = resolved.supplierVid || (await this.findCjVid(resolved.supplierSku, resolved.supplierPid, item));
        if (!vid) return { blocked: `No exact CJ variant match for SKU ${item.storeSku}` };
        line.vid = vid;
      }
      lines.push(line);
    }
    return { supplier, lines };
  }

  private async findCjVid(supplierSku: string, supplierPid: string | null | undefined, item: OrderItem) {
    const candidate = supplierSku.replace(/^CJ-/, '');
    // The mapped supplier SKU may itself be a CJ variant id.
    const byVid = await cjClient
      .request('/product/variant/queryByVid', 'GET', undefined, { vid: candidate })
      .catch(() => null);
    if (byVid?.data?.vid && String(byVid.data.vid) === candidate) return candidate;

    const detail = await cjProductService.getProductDetail(supplierPid || candidate);
    if (!detail?.variants?.length) return null;
    return pickCjVariant(detail.variants, {
      supplierSku,
      storeSku: item.storeSku,
      externalVariantId: item.externalVariantId,
    });
  }

  /** Returns a reason when CJ reports too little stock; a failed stock lookup does not block. */
  private async checkCjStock(lines: PlannedLine[]): Promise<string | null> {
    for (const l of lines) {
      try {
        const stockRes = await cjClient.request('/product/stock/queryByVid', 'GET', undefined, { vid: l.vid });
        const available = stockRes?.data?.inventory ?? stockRes?.data?.stock ?? null;
        if (available !== null && available < l.item.quantity) {
          return `Insufficient stock for VID ${l.vid}: available ${available}, needed ${l.item.quantity}`;
        }
      } catch {
        // Non-fatal: CJ rejects the order itself if stock is really short.
      }
    }
    return null;
  }
}

export const orderDispatcher = new OrderDispatcher();
