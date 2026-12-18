import { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '../middleware/authAdmin.js';
import { createHttpError } from '../services/reorder.helpers.js';
import { AUDIT_ACTIONS, recordAudit } from '../services/auditLog.service.js';
import { newsletterService, type NewsletterActor } from '../services/newsletter.service.js';
import { subscribersCsv } from '../utils/newsletterView.js';
import { listSubscribersSchema, subscriberIdParamSchema } from '../validators/newsletter.validator.js';

/** Admin newsletter list (DS-56), mounted at /api/admin/newsletter behind authAdmin + requireStaff. */

function actorOf(req: AuthenticatedRequest): NewsletterActor {
  if (!req.user) throw createHttpError('Authentication required.', 401);
  return { adminId: req.user.adminId, email: req.user.email };
}

export const newsletterAdminController = {
  async list(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const params = listSubscribersSchema.parse(req.query);
      return res.status(200).json({ success: true, data: await newsletterService.list(params) });
    } catch (error) {
      return next(error);
    }
  },

  /** The whole list as CSV. Exports are personal data leaving the system, so each one is audited. */
  async exportCsv(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const actor = actorOf(req);
      const rows = await newsletterService.listAllForExport();
      await recordAudit({
        actorId: actor.adminId,
        actorEmail: actor.email,
        action: AUDIT_ACTIONS.newsletterExported,
        targetType: 'newsletter_subscriber',
        after: { count: rows.length },
      });
      const day = new Date().toISOString().slice(0, 10);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="newsletter-subscribers-${day}.csv"`);
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).send(subscribersCsv(rows));
    } catch (error) {
      return next(error);
    }
  },

  async remove(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = subscriberIdParamSchema.parse(req.params);
      await newsletterService.remove(id, actorOf(req));
      return res.status(200).json({ success: true });
    } catch (error) {
      return next(error);
    }
  },
};
