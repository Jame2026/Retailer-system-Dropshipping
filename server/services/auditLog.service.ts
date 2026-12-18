import { Prisma } from '@prisma/client';
import { prisma } from '../database/client.js';
import { logger } from '../utils/logger.js';
import { mask } from '../utils/secretBox.js';

/**
 * Admin audit trail for payment settings and refunds (DS-37) and blog posts (DS-54).
 *
 * Writing an entry must never be the reason an action fails — a refund that
 * reached Stripe is not undone by a logging error — so `recordAudit` swallows
 * its own failures and shouts in the log instead.
 */

export const AUDIT_ACTIONS = {
  settingsUpdated: 'payments.settings.updated',
  modeSwitched: 'payments.mode.switched',
  connectionTested: 'payments.connection.tested',
  refundIssued: 'payments.refund.issued',
  blogPostCreated: 'blog.post.created',
  blogPostUpdated: 'blog.post.updated',
  blogPostDeleted: 'blog.post.deleted',
  newsletterSubscriberDeleted: 'newsletter.subscriber.deleted',
  newsletterExported: 'newsletter.exported',
  brandLogoUpdated: 'brand.logo.updated',
} as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];

export interface AuditEntry {
  actorId?: string | null;
  actorEmail: string;
  action: AuditAction;
  targetType?: string | null;
  targetId?: string | null;
  before?: unknown;
  after?: unknown;
}

/** Anything that still looks like a live secret is masked on the way in. */
const SECRET_SHAPE = /^(?:sk|rk|whsec)_[A-Za-z0-9_]{8,}$/;

export function scrubSecrets(value: unknown): unknown {
  if (typeof value === 'string') return SECRET_SHAPE.test(value) ? mask(value) : value;
  if (Array.isArray(value)) return value.map(scrubSecrets);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scrubSecrets(v)]));
  }
  return value;
}

function asJson(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined) return undefined;
  return scrubSecrets(value) as Prisma.InputJsonValue;
}

export async function recordAudit(entry: AuditEntry): Promise<void> {
  try {
    await prisma.adminAuditLog.create({
      data: {
        actorId: entry.actorId ?? null,
        actorEmail: entry.actorEmail,
        action: entry.action,
        targetType: entry.targetType ?? null,
        targetId: entry.targetId ?? null,
        before: asJson(entry.before),
        after: asJson(entry.after),
      },
    });
  } catch (error) {
    logger.error(
      { err: (error as Error).message, action: entry.action, actor: entry.actorEmail },
      'Failed to write admin audit entry'
    );
  }
}

export async function listAudit(params: { targetId?: string; action?: string; limit?: number }) {
  const limit = Math.min(Math.max(params.limit ?? 20, 1), 100);
  return prisma.adminAuditLog.findMany({
    where: {
      ...(params.targetId ? { targetId: params.targetId } : {}),
      ...(params.action ? { action: params.action } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
}
