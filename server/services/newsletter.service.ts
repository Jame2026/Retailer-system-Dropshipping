import { Prisma } from '@prisma/client';
import { prisma } from '../database/client.js';
import { createHttpError } from './reorder.helpers.js';
import { AUDIT_ACTIONS, recordAudit } from './auditLog.service.js';
import { maskEmail } from '../utils/newsletterView.js';

/** Newsletter subscribers (DS-56). Sending is not built yet; this keeps the list. */

export interface NewsletterActor {
  adminId: string;
  email: string;
}

const FIELDS = { id: true, email: true, source: true, consentedAt: true, createdAt: true } as const;

export const newsletterService = {
  /**
   * Adds the email, or renews the consent time when it is already on the list.
   * The caller always gets the same answer, so the form never reveals who is subscribed.
   */
  async subscribe(email: string, source = 'footer'): Promise<void> {
    await prisma.newsletterSubscriber.upsert({
      where: { email },
      create: { email, source },
      update: { consentedAt: new Date() },
    });
  },

  async list(params: { page: number; limit: number; search?: string }) {
    const where: Prisma.NewsletterSubscriberWhereInput = params.search
      ? { email: { contains: params.search.toLowerCase(), mode: 'insensitive' } }
      : {};
    const [items, total] = await Promise.all([
      prisma.newsletterSubscriber.findMany({
        where,
        select: FIELDS,
        orderBy: { createdAt: 'desc' },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      prisma.newsletterSubscriber.count({ where }),
    ]);
    return { items, total, page: params.page, limit: params.limit, totalPages: Math.max(1, Math.ceil(total / params.limit)) };
  },

  async listAllForExport() {
    return prisma.newsletterSubscriber.findMany({ select: FIELDS, orderBy: { createdAt: 'asc' } });
  },

  /** Removes the person from the list for good (their right to erasure). The audit keeps only a masked email. */
  async remove(id: string, actor: NewsletterActor) {
    const found = await prisma.newsletterSubscriber.findUnique({ where: { id }, select: FIELDS });
    if (!found) throw createHttpError('Subscriber not found.', 404);
    await prisma.newsletterSubscriber.delete({ where: { id } });
    await recordAudit({
      actorId: actor.adminId,
      actorEmail: actor.email,
      action: AUDIT_ACTIONS.newsletterSubscriberDeleted,
      targetType: 'newsletter_subscriber',
      targetId: id,
      before: { email: maskEmail(found.email), source: found.source },
    });
  },
};
