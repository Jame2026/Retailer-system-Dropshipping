import { Response, NextFunction } from 'express';
import { orderService } from '../services/order.service.js';
import { prisma } from '../database/client.js';
import { AuthenticatedRequest, isStaffRole } from '../middleware/authAdmin.js';
import { toCustomerOrder } from '../utils/orderView.js';

export async function getOrderById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const id = String(req.params.id);
      let order = await prisma.order.findUnique({
        where: { id },
        include: {
          items: {
            include: {
              skuMapping: true,
            },
          },
          fulfillments: true,
          billingTransactions: true,
        },
      });

      if (!order) {
        return res.status(404).json({ success: false, error: 'Order not found' });
      }

      if (!isStaffRole(req.user?.role)) {
        const isOwner =
          (order.customerId && order.customerId === req.user?.adminId) ||
          order.customerEmail.toLowerCase() === (req.user?.email || '').toLowerCase();
        if (!isOwner) {
          return res.status(403).json({ success: false, error: 'Not authorized to view this order' });
        }
      }

      if (isStaffRole(req.user?.role) && order.supplierOrderId && order.supplierType === 'CJ' && order.status !== 'DELIVERED') {
        try {
          const synced = await orderService.syncCjOrderStatus(order.id);
          if (synced) {
            order = {
              ...order,
              ...synced,
              items: (synced as any).items || (order as any).items || [],
            };
          }
        } catch {
          // Keep current order state
        }
      }

      if (!order) {
        return res.status(404).json({ success: false, error: 'Order not found' });
      }

      const rawItems = (order as any).items || [];
      const enrichedItems = rawItems.map((item: any) => {
        let imageUrl = item.imageUrl || item.skuMapping?.productImage;
        if (!imageUrl) {
          const t = (item.title || '').toLowerCase();
          if (t.includes('lamp') || t.includes('charger') || t.includes('speaker')) {
            imageUrl = 'https://cf.cjdropshipping.com/667bbd9d-e23d-453c-8f31-bd355107f90f.jpg';
          } else if (t.includes('pant') || t.includes('dress') || t.includes('cloth')) {
            imageUrl = 'https://cf.cjdropshipping.com/saleyee-import/4e022bc55ce0462b8086380cc4b06aa9.jpg';
          } else {
            imageUrl = 'https://cf.cjdropshipping.com/667bbd9d-e23d-453c-8f31-bd355107f90f.jpg';
          }
        }
        return { ...item, imageUrl };
      });

      return res.status(200).json({
        success: true,
        data: isStaffRole(req.user?.role)
          ? { ...order, items: enrichedItems }
          : toCustomerOrder({ ...order, items: enrichedItems }),
      });
    } catch (error) {
      return next(error);
    }
  }
