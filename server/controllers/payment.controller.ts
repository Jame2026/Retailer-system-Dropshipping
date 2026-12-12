import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { createOrderPaymentIntent } from '../services/payment.intent.js';
import { verifyStripeEvent, handleStripeEvent } from '../services/payment.webhook.js';
import { getPaymentSettings } from '../services/paymentSettings.service.js';

const orderIdSchema = z.string().uuid('A valid order id is required.');

export class PaymentController {

  /**
   * What the storefront needs in order to draw a payment form (DS-37).
   * The publishable key is public by design; nothing else here is a secret.
   */
  async publicConfig(_req: Request, res: Response, next: NextFunction) {
    try {
      const settings = await getPaymentSettings();
      return res.status(200).json({
        success: true,
        data: {
          enabled: settings.enabled && settings.secretKey.length > 0,
          mode: settings.mode,
          publishableKey: settings.publishableKey,
          currency: settings.currency,
          demoEnabled: env.NODE_ENV !== 'production' && env.DEMO_PAYMENTS_ENABLED,
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async createIntent(req: Request, res: Response, next: NextFunction) {
    try {
      const orderId = orderIdSchema.parse(req.params.id);
      const intent = await createOrderPaymentIntent(orderId);

      return res.status(201).json({
        success: true,
        data: {
          clientSecret: intent.clientSecret,
          amountCents: intent.amountCents,
          currency: intent.currency,
          orderNumber: intent.orderNumber,
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async stripeWebhook(req: Request, res: Response, next: NextFunction) {
    let eventId = 'unknown';
    try {
      const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
      const event = await verifyStripeEvent(raw, req.get('stripe-signature'));
      eventId = event.id;

      const outcome = await handleStripeEvent(event);
      return res.status(200).json({ received: true, ...outcome });
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 400 || status === 503) return next(error);
      logger.error({ eventId, err: (error as Error).message }, 'Stripe webhook handler failed — asking Stripe to retry');
      return res.status(500).json({ received: false, error: 'Webhook handling failed' });
    }
  }
}

export const paymentController = new PaymentController();
