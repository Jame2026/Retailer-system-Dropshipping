import { prisma } from '../database/client.js';

export interface ClaimInput {
  provider: string;
  eventId: string;
  type: string;
  orderId?: string | null;
}

/** Record an event id. False means it was already recorded, so this delivery is a repeat. */
export async function claimWebhookEvent(input: ClaimInput): Promise<boolean> {
  try {
    await prisma.webhookEvent.create({
      data: {
        provider: input.provider,
        eventId: input.eventId,
        type: input.type,
        orderId: input.orderId ?? null,
      },
    });
    return true;
  } catch (err) {
    if ((err as { code?: string }).code === 'P2002') return false;
    throw err;
  }
}

/** Forget an event id so a redelivery is not mistaken for a repeat (used when handling failed). */
export async function releaseWebhookEvent(provider: string, eventId: string): Promise<void> {
  await prisma.webhookEvent.deleteMany({ where: { provider, eventId } }).catch(() => undefined);
}

interface CjEnvelope {
  type?: unknown;
  messageType?: unknown;
  messageId?: unknown;
}

/**
 * CJ tells receivers to use `messageId` as the idempotency key. Its docs also say
 * sample ids repeat across topics, so the key carries the topic and change kind too.
 * Returns null when a push has no usable messageId (it is then handled as before).
 */
export function cjEventKey(event: CjEnvelope | null | undefined): string | null {
  const raw = event?.messageId;
  const id = typeof raw === 'string' ? raw.trim() : typeof raw === 'number' ? String(raw) : '';
  if (!id || !event?.type) return null;
  return `${String(event.type)}:${String(event.messageType ?? '')}:${id}`;
}