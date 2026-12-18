import { Request, Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '../middleware/authAdmin.js';
import { createHttpError } from '../services/reorder.helpers.js';
import { brandService } from '../services/brand.service.js';
import { updateBrandSchema } from '../validators/brand.validator.js';

/** Brand settings (DS-57): public read at /api/brand, staff write at /api/admin/brand. */
export const brandController = {
  async show(_req: Request, res: Response, next: NextFunction) {
    try {
      // Short cache: a change in admin reaches shoppers within a minute.
      res.setHeader('Cache-Control', 'public, max-age=60');
      return res.status(200).json({ success: true, data: await brandService.get() });
    } catch (error) {
      return next(error);
    }
  },

  async update(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) throw createHttpError('Authentication required.', 401);
      const input = updateBrandSchema.parse(req.body ?? {});
      const saved = await brandService.update(input, { adminId: req.user.adminId, email: req.user.email });
      return res.status(200).json({ success: true, data: saved });
    } catch (error) {
      return next(error);
    }
  },
};
