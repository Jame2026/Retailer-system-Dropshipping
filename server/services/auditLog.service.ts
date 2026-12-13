import { Prisma } from '@prisma/client';
import { prisma } from '../database/client.js';
import { logger } from '../utils/logger.js';
import { mask } from '../utils/secretBox.js';

export const AUDIT_ACTIONS = {
  settingsUpdated: 'payments.settings.updated',
  modeSwitched: 'payments.mode.switched',
  connectionTested: 'payments.connection.tested',
  refundIssued: 'payments.refund.issued',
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

const SECRET_SHAPE = /^(?:sk|rk|whsec)_\w{8,}$/;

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
