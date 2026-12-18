import { Request, Response, NextFunction } from 'express';
import { newsletterService } from '../services/newsletter.service.js';
import { subscribeSchema } from '../validators/newsletter.validator.js';

/** Public newsletter sign-up (DS-56), mounted at /api/newsletter. */

const THANKS = "Thanks! You're on the list.";

export const newsletterController = {
  async subscribe(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, website } = subscribeSchema.parse(req.body ?? {});
      // A filled bot trap gets the normal answer, so the script learns nothing, but nothing is saved.
      if (!website) await newsletterService.subscribe(email);
      return res.status(200).json({ success: true, message: THANKS });
    } catch (error) {
      return next(error);
    }
  },
};
