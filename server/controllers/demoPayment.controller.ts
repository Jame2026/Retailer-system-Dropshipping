import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { simulateOrderPayment } from '../services/demoPayment.service.js';
const demoPaymentSchema = z.object({ email: z.string().trim().email(), outcome: z.enum(['success', 'failed', 'cancelled']) });
export async function createDemoPayment(req: Request, res: Response, next: NextFunction) {
  try {
    const input = demoPaymentSchema.parse(req.body);
    const result = await simulateOrderPayment(String(req.params.id || ''), input.email, input.outcome);
    return res.status(200).json({ success: true, data: result });
  } catch (error) { return next(error); }
}
