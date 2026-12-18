import { Request, Response, NextFunction } from 'express';
import { europeTrendingService } from '../services/europeTrending.service.js';

export const europeTrendingController = {
  async getEuropeTrending(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await europeTrendingService.getEuropeTrending();
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  },
};
