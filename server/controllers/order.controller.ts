import { Request, Response, NextFunction } from 'express';
import { orderService } from '../services/order.service.js';
import {
  manualOrderOverrideSchema,
  updateOrderAddressSchema,
  checkoutSchema,
  priceCartSchema,
} from '../validators/order.validator.js';
import { createCheckoutOrder } from '../services/order.checkout.js';
import { cartService, fromCents } from '../services/cart.service.js';
import { AuthenticatedRequest } from '../middleware/authAdmin.js';
import { getOrderById } from './order.detail.controller.js';

export class OrderController {
  async getOrders(req: Request, res: Response, next: NextFunction) {
    try {
      const { status, search, page, limit } = req.query;
      const result = await orderService.getOrders({
        status: status as any,
        search: search as string,
        page: page ? Number(page) : 1,
        limit: limit ? Number(limit) : 50,
      });

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async getOrderById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    return getOrderById(req, res, next);
  }

  async manualOverride(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = manualOrderOverrideSchema.parse(req.body);
      const updated = await orderService.manualOverride(
        validated.orderId,
        validated.action,
        validated.targetSupplier as any,
        validated.notes
      );

      return res.status(200).json({
        success: true,
        message: `Action ${validated.action} executed successfully`,
        data: updated,
      });
    } catch (error) {
      return next(error);
    }
  }

  async retryOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const id = String(req.params.id);
      const result = await orderService.dispatchOrderToSupplier(id);

      return res.status(200).json({
        success: true,
        message: 'Order dispatch triggered',
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async syncCjStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const id = String(req.params.id);
      const result = await orderService.syncCjOrderStatus(id);

      return res.status(200).json({
        success: true,
        message: 'CJ Order status synchronized',
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateAddress(req: Request, res: Response, next: NextFunction) {
    try {
      const id = String(req.params.id);
      const validated = updateOrderAddressSchema.parse(req.body);
      const updated = await orderService.updateOrderAddress(id, validated);
      return res.status(200).json({ success: true, message: 'Address updated', data: updated });
    } catch (error) {
      return next(error);
    }
  }

  async priceCart(req: Request, res: Response, next: NextFunction) {
    try {
      const { items } = priceCartSchema.parse(req.body);
      const cart = await cartService.priceCart({ items });

      return res.status(200).json({
        success: true,
        data: {
          currency: cart.currency,
          lines: cart.lines.map((line) => ({
            productId: line.productId,
            sku: line.sku,
            variantId: line.variantId,
            variantName: line.variantName,
            title: line.title,
            image: line.image,
            quantity: line.quantity,
            unitPrice: fromCents(line.unitPriceCents),
            lineTotal: fromCents(line.lineTotalCents),
          })),
          subtotal: fromCents(cart.subtotalCents),
          shipping: fromCents(cart.shippingCents),
          total: fromCents(cart.totalCents),
          freeShippingThreshold: fromCents(cart.freeShippingThresholdCents),
        },
      });
    } catch (error) {
      return next(error);
    }
  }
  async checkout(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const input = checkoutSchema.parse(req.body);
      const { order, cart } = await createCheckoutOrder({
        shipping: input.shipping,
        items: input.items,
        customerId: req.user?.adminId || null,
      });

      return res.status(201).json({
        success: true,
        message: 'Order created and awaiting payment',
        data: {
          id: order.id,
          orderNumber: order.orderNumber,
          status: order.status,
          financialStatus: order.financialStatus,
          currency: cart.currency,
          subtotal: fromCents(cart.subtotalCents),
          shipping: fromCents(cart.shippingCents),
          total: fromCents(cart.totalCents),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async simulateOrder(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const payload = {
        ...req.body,
        customerId: req.user?.adminId || req.body?.customerId || null,
        email: req.body?.email || req.user?.email,
      };
      const order = await orderService.createStoreOrder(payload);

      return res.status(201).json({
        success: true,
        message: 'Simulated order created successfully',
        data: order,
      });
    } catch (error) {
      return next(error);
    }
  }
}

export const orderController = new OrderController();
