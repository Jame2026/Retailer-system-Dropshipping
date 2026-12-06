import type { IncomingMessage } from 'node:http';
import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';
import { cjClient } from '../integrations/cj/cj.client.js';
import { verifyCjSignature } from '../utils/cjWebhookSignature.js';
import { logger } from '../utils/logger.js';

type WithRawBody = { rawBody?: Buffer };

/** `express.json({ verify })` hook: keep the exact bytes of supplier webhooks so the signature can be checked. */
export function captureRawBody(req: IncomingMessage, _res: unknown, buf: Buffer) {
  if (req.url?.startsWith('/webhooks/')) (req as IncomingMessage & WithRawBody).rawBody = Buffer.from(buf);
}

/** CJ's registration check carries no event type and the handler does nothing with it but answer 200. */
function isRegistrationCheck(body: any): boolean {
  return !body?.type;
}

export function resolveCjWebhookSecret(): string {
  const fromClient = cjClient.getOpenId();
  return env.CJ_WEBHOOK_OPEN_ID || (fromClient ? String(fromClient) : '');
}

/**
 * Reject CJ webhook events that are not signed with our openId. Without a known
 * secret every event is refused (fail closed); set CJ_WEBHOOK_OPEN_ID.
 */
export function verifyCjWebhook(req: Request, res: Response, next: NextFunction) {
  if (isRegistrationCheck(req.body)) return next();

  const secret = resolveCjWebhookSecret();
  if (!secret) {
    logger.error('CJ webhook refused: no openId known to verify the signature. Set CJ_WEBHOOK_OPEN_ID.');
    return res.status(503).json({ code: 503, result: false, message: 'Webhook verification not configured' });
  }

  const raw = (req as Request & WithRawBody).rawBody;
  const sign = req.get('sign');
  if (!raw || !verifyCjSignature(raw, sign, secret)) {
    logger.warn({ type: req.body?.type, hasSign: !!sign, ip: req.ip }, 'CJ webhook rejected: bad or missing signature');
    return res.status(401).json({ code: 401, result: false, message: 'Invalid signature' });
  }
  return next();
}
