import { Response, NextFunction } from 'express';
import { OrderStatus } from '@prisma/client';
import { prisma } from '../database/client.js';
import { AuthenticatedRequest, isStaffRole } from '../middleware/authAdmin.js';
import { toCustomerOrder } from '../utils/orderView.js';
import { orderService } from '../services/order.service.js';
import { reorderService } from '../services/reorder.service.js';

export class CustomerOrderController {
  async getMyOrders(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.adminId;
      const email = req.user!.email;

      const orders = await prisma.order.findMany({
        where: {
          OR: [{ customerId: userId }, { customerEmail: { equals: email, mode: 'insensitive' } }],
        },
        include: {
          items: true,
          fulfillments: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 30,
      });

      return res.status(200).json({ success: true, data: { orders: orders.map((o) => toCustomerOrder(o)) } });
    } catch (error) {
      return next(error);
    }
  }

  async cancelMyOrder(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const id = String(req.params.id);
      const userId = req.user!.adminId;
      const email = req.user!.email;

      const order = await prisma.order.findUnique({ where: { id } });
      if (!order) {
        return res.status(404).json({ success: false, error: 'Order not found' });
      }

      const isOwner = order.customerId === userId || order.customerEmail.toLowerCase() === email.toLowerCase();
      if (!isOwner && req.user!.role === 'customer') {
        return res.status(403).json({ success: false, error: 'Not authorized to cancel this order' });
      }

      if (order.status !== OrderStatus.PENDING_HOLD) {
        return res.status(400).json({
          success: false,
          error: 'Orders can only be self-cancelled during the 6-hour hold window.',
        });
      }

      const cancelled = await orderService.cancelOrder(order.id, 'Cancelled by customer within hold window', {
        from: [OrderStatus.PENDING_HOLD],
      });
      if (!cancelled) {
        return res.status(404).json({ success: false, error: 'Order not found' });
      }
      const view = isStaffRole(req.user!.role) ? cancelled : toCustomerOrder(cancelled);
      return res.status(200).json({ success: true, data: view });
    } catch (error) {
      return next(error);
    }
  }
  async getPreviouslyOrderedProducts(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }
      const products = await reorderService.getPreviouslyOrderedProducts(
        req.user.adminId,
        req.user.email
      );
      return res.json({ success: true, data: products });
    } catch (error) {
      return next(error);
    }
  }

  async reorderOrder(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }
      const data = await reorderService.buildReorderItems(
        String(req.params.id),
        req.user.adminId,
        req.user.email,
        req.user.role
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }
}

export const customerOrderController = new CustomerOrderController();
