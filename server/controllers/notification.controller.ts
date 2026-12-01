import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middleware/authAdmin.js';
import { notificationService } from '../services/notification.service.js';

const markReadSchema = z.object({
  id: z.string().trim().min(1).max(200).optional(),
});

export class NotificationController {
  async list(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }
      const data = await notificationService.getNotifications(req.user.adminId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async markRead(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }
      const parsed = markReadSchema.parse(req.body || {});
      await notificationService.markRead(req.user.adminId, parsed.id);
      return res.json({ success: true });
    } catch (error) {
      return next(error);
    }
  }
}

export const notificationController = new NotificationController();
