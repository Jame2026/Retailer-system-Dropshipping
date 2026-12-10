// In-memory stand-in for prisma.webhookEvent: enough to prove that a replayed
// Stripe delivery is refused by the unique (provider, eventId) constraint.

export type EventRow = { provider: string; eventId: string; type: string; orderId: string | null };

export const webhookEvents = new Map<string, EventRow>();

const keyOf = (provider: string, eventId: string) => `${provider}:${eventId}`;

export const fakeWebhookEvent = {
  async create({ data }: any) {
    const key = keyOf(data.provider, data.eventId);
    if (webhookEvents.has(key)) {
      // Prisma's unique-constraint error code, which the service catches.
      throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
    }
    const row: EventRow = {
      provider: data.provider,
      eventId: data.eventId,
      type: data.type,
      orderId: data.orderId ?? null,
    };
    webhookEvents.set(key, row);
    return { id: key, receivedAt: new Date(), ...row };
  },
  async deleteMany({ where }: any) {
    const key = keyOf(where.provider, where.eventId);
    return { count: webhookEvents.delete(key) ? 1 : 0 };
  },
  async findMany() {
    return [...webhookEvents.values()];
  },
};

export async function installWebhookEventFake() {
  const { prisma } = await import('../../database/client.js');
  Object.defineProperty(prisma, 'webhookEvent', { value: fakeWebhookEvent, configurable: true });
}

export function resetWebhookEvents() {
  webhookEvents.clear();
}
