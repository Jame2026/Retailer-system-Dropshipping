import { prisma } from '../database/client.js';
import { Order, OrderStatus, SupplierType } from '@prisma/client';
import { planOrder, checkCjStock, type Plan } from './order.dispatchPlan.js';
import { claimDispatch, finishDispatch } from './order.stateMachine.js';
import { cjOrder } from '../integrations/cj/cj.order.js';
import { zendropClient } from '../integrations/zendrop/zendrop.client.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export { pickCjVariant } from './order.dispatchPlan.js';

type FinishData = Parameters<typeof finishDispatch>[3];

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
      plan = await planOrder(order.items, forceSupplier);
      if (!('blocked' in plan) && plan.supplier === SupplierType.CJ) {
        const stockProblem = await checkCjStock(plan.lines);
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
}

export const orderDispatcher = new OrderDispatcher();
