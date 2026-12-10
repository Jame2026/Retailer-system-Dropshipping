import { Request, Response, NextFunction } from 'express';
import { createOrderCheckoutSession } from '../integrations/stripe/checkout.service.js';

export async function createPaymentSession(req: Request, res: Response, next: NextFunction) {
  try {
    const orderId = String(req.params.id || '');
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    if (!orderId || !email.trim()) return res.status(400).json({ success: false, error: 'Order ID and checkout email are required.' });
    const session = await createOrderCheckoutSession(orderId, email);
    return res.status(200).json({ success: true, data: session });
  } catch (error) { return next(error); }
}
