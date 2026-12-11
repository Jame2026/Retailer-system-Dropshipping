import { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '../middleware/authAdmin.js';
import { createHttpError } from '../services/reorder.helpers.js';
import {
  getMaskedPaymentSettings,
  getPaymentSettings,
  savePaymentSettings,
  type SettingsActor,
} from '../services/paymentSettings.service.js';
import { toMasked } from '../services/paymentSettings.helpers.js';
import { AUDIT_ACTIONS, recordAudit } from '../services/auditLog.service.js';
import { listDisputes, listPayments, testStripeConnection, webhookInfo } from '../services/paymentAdmin.service.js';
import { getPaymentDetail } from '../services/paymentAdmin.detail.js';
import { refundOrder } from '../services/paymentRefund.service.js';
import {
  listPaymentsSchema,
  orderIdParamSchema,
  refundSchema,
  updatePaymentSettingsSchema,
} from '../validators/paymentAdmin.validator.js';

/** Admin Payments API (DS-37). Every response goes through a masking step; no secret leaves here. */
export class PaymentAdminController {

  private actorOf(req: AuthenticatedRequest): SettingsActor {
    if (!req.user) throw createHttpError('Authentication required.', 401);
    return { adminId: req.user.adminId, email: req.user.email };
  }

  async getSettings(_req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      return res.status(200).json({ success: true, data: await getMaskedPaymentSettings() });
    } catch (error) {
      return next(error);
    }
  }

  async updateSettings(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const actor = this.actorOf(req);
      const input = updatePaymentSettingsSchema.parse(req.body);
      const current = await getPaymentSettings();

      // Going live is the one change that can charge a real card by mistake.
      const switchingToLive = input.mode === 'live' && current.mode !== 'live';
      if (switchingToLive && input.confirmLive !== 'LIVE') {
        throw createHttpError('Type LIVE to confirm switching this store to live payments.', 400);
      }

      const { confirmLive, ...settings } = input;
      const { before, after } = await savePaymentSettings(settings, actor);

      await recordAudit({
        actorId: actor.adminId,
        actorEmail: actor.email,
        action: switchingToLive ? AUDIT_ACTIONS.modeSwitched : AUDIT_ACTIONS.settingsUpdated,
        targetType: 'payment_settings',
        targetId: 'stripe',
        before: toMasked(before),
        after: toMasked(after),
      });

      return res.status(200).json({ success: true, data: toMasked(after) });
    } catch (error) {
      return next(error);
    }
  }

  async testConnection(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const actor = this.actorOf(req);
      const result = await testStripeConnection();
      await recordAudit({
        actorId: actor.adminId,
        actorEmail: actor.email,
        action: AUDIT_ACTIONS.connectionTested,
        targetType: 'payment_settings',
        targetId: 'stripe',
        after: { ok: result.ok, accountId: result.accountId, mode: result.mode },
      });
      return res.status(result.ok ? 200 : 502).json({ success: result.ok, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async getWebhookInfo(_req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      return res.status(200).json({ success: true, data: await webhookInfo() });
    } catch (error) {
      return next(error);
    }
  }

  async getPayments(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const params = listPaymentsSchema.parse(req.query);
      return res.status(200).json({ success: true, data: await listPayments(params) });
    } catch (error) {
      return next(error);
    }
  }

  async getPayment(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const orderId = orderIdParamSchema.parse(req.params.orderId);
      return res.status(200).json({ success: true, data: await getPaymentDetail(orderId) });
    } catch (error) {
      return next(error);
    }
  }

  async refund(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const actor = this.actorOf(req);
      const orderId = orderIdParamSchema.parse(req.params.orderId);
      const body = refundSchema.parse(req.body ?? {});
      const amount = body.full ? null : body.amountCents ?? null;

      const result = await refundOrder(orderId, amount, actor);
      return res.status(200).json({
        success: true,
        message: 'Refund sent to Stripe. The order updates when Stripe confirms it.',
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async getDisputes(_req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      return res.status(200).json({ success: true, data: await listDisputes() });
    } catch (error) {
      return next(error);
    }
  }
}

export const paymentAdminController = new PaymentAdminController();
