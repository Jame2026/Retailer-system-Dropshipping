import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/authAdmin.js';
import { savedProductService } from '../services/savedProduct.service.js';
import {
  saveProductSchema,
  syncSavedProductsSchema,
} from '../validators/savedProduct.validator.js';

export class SavedProductController {
  async index(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const items = await savedProductService.listForUser(req.user!.adminId);
      return res.status(200).json({ success: true, data: { items } });
    } catch (error) {
      return next(error);
    }
  }

  async store(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const validated = saveProductSchema.parse(req.body);
      const item = await savedProductService.saveForUser(req.user!.adminId, validated);
      return res.status(200).json({ success: true, data: item });
    } catch (error) {
      return next(error);
    }
  }

  async sync(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { items } = syncSavedProductsSchema.parse(req.body);
      const merged = await savedProductService.syncForUser(req.user!.adminId, items);
      return res.status(200).json({ success: true, data: { items: merged } });
    } catch (error) {
      return next(error);
    }
  }

  async destroy(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      await savedProductService.removeForUser(req.user!.adminId, String(req.params.idOrSku));
      return res.status(200).json({ success: true });
    } catch (error) {
      return next(error);
    }
  }

  async clear(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      await savedProductService.clearForUser(req.user!.adminId);
      return res.status(200).json({ success: true });
    } catch (error) {
      return next(error);
    }
  }
}

export const savedProductController = new SavedProductController();
