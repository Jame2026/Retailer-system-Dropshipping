import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger.js';
import { webhookService } from '../services/webhook.service.js';
import { claimWebhookEvent, releaseWebhookEvent, cjEventKey } from '../services/webhook.dedupe.js';

const CJ = 'cj';

export class WebhookController {
  async handleSupplierWebhook(req: Request, res: Response, next: NextFunction) {
    let claimedKey: string | null = null;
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

      // The signature was already verified by middleware, so only genuine CJ pushes get here.
      const key = cjEventKey(event);
      if (key) {
        const isNew = await claimWebhookEvent({ provider: CJ, eventId: key, type: String(event.type) });
        if (!isNew) {
          logger.info({ type: event.type, messageId: event.messageId }, 'CJ webhook ignored: already processed');
          return res.status(200).json({ code: 200, result: true, message: 'duplicate ignored' });
        }
        claimedKey = key;
      }

      const { type, params } = event || {};
      if (type === 'LOGISTIC' && params) {
        await webhookService.handleLogisticEvent(params);
      } else if (type === 'ORDER' && params) {
        await webhookService.handleOrderEvent(params);
      }

      return res.status(200).json({ code: 200, result: true, message: 'ok' });
    } catch (error) {
      if (claimedKey) await releaseWebhookEvent(CJ, claimedKey);
      return next(error);
    }
  }
}

export const webhookController = new WebhookController();