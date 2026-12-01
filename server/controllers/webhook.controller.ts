import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger.js';
import { webhookService } from '../services/webhook.service.js';

export class WebhookController {
  async handleSupplierWebhook(req: Request, res: Response, next: NextFunction) {
    try {
      const event = req.body;
      const sign = req.headers['sign'] as string;
      logger.info({ type: event?.type, messageId: event?.messageId, hasSign: !!sign }, 'Received CJ Dropshipping webhook push');

      if (event?.messageId === 'wallet-registration-check' || (event?.openId && !event?.type)) {
        return res.status(200).json({
          code: 200,
          result: true,
          message: 'Webhook registration validated successfully',
        });
      }

      const { type, params } = event || {};
      if (type === 'LOGISTIC' && params) {
        await webhookService.handleLogisticEvent(params);
      } else if (type === 'ORDER' && params) {
        await webhookService.handleOrderEvent(params);
      }

      return res.status(200).json({ code: 200, result: true, message: 'ok' });
    } catch (error) {
      return next(error);
    }
  }
}

export const webhookController = new WebhookController();
