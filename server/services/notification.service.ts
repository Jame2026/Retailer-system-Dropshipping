import { prisma } from '../database/client.js';

export interface AdminNotification {
  id: string;
  type: 'order' | 'alert' | 'shipping' | 'sourcing';
  severity: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  link: string;
  createdAt: string;
  read: boolean;
}

export interface NotificationsFeed {
  items: AdminNotification[];
  unreadCount: number;
  lastReadAt: string | null;
}

const READ_AT_PREFIX = 'notifications.lastReadAt.';
const READ_IDS_PREFIX = 'notifications.readIds.';
const MAX_READ_IDS = 100;

interface ReadState {
  lastReadAt: Date | null;
  readIds: Set<string>;
}

function isNotificationRead(id: string, createdAt: Date, state: ReadState): boolean {
  if (state.readIds.has(id)) return true;
  if (state.lastReadAt && createdAt.getTime() <= state.lastReadAt.getTime()) return true;
  return false;
}

export class NotificationService {
  constructor(private readonly db: typeof prisma = prisma) {}

  private async getReadState(adminId: string): Promise<ReadState> {
    const rows = await this.db.appSetting.findMany({
      where: {
        key: { in: [`${READ_AT_PREFIX}${adminId}`, `${READ_IDS_PREFIX}${adminId}`] },
      },
    });

    let lastReadAt: Date | null = null;
    let readIds = new Set<string>();

    for (const row of rows) {
      if (row.key === `${READ_AT_PREFIX}${adminId}`) {
        const parsed = new Date(row.value);
        if (!Number.isNaN(parsed.getTime())) lastReadAt = parsed;
      } else if (row.key === `${READ_IDS_PREFIX}${adminId}`) {
        try {
          const arr = JSON.parse(row.value);
          if (Array.isArray(arr)) readIds = new Set(arr.map(String));
        } catch {
          // Ignore malformed readIds
        }
      }
    }

    return { lastReadAt, readIds };
  }

  async getNotifications(adminId: string): Promise<NotificationsFeed> {
    const [readState, recentOrders, failedTx, pendingSourcing] = await Promise.all([
      this.getReadState(adminId),
      this.db.order.findMany({
        orderBy: { updatedAt: 'desc' },
        take: 15,
        select: {
          id: true,
          orderNumber: true,
          status: true,
          totalPrice: true,
          shippingCity: true,
          lastErrorReason: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      this.db.billingTransaction.findMany({
        where: { status: 'FAILED' },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          orderId: true,
          amount: true,
          failureReason: true,
          createdAt: true,
          order: { select: { orderNumber: true } },
        },
      }),
      this.db.sourcingRequest.findMany({
        where: { status: 'PENDING' },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          productUrl: true,
          createdAt: true,
        },
      }),
    ]);

    const items: AdminNotification[] = [];

    for (const order of recentOrders) {
      const id = `order:${order.id}:${order.status}`;
      const ts = order.updatedAt;
      let severity: AdminNotification['severity'] = 'info';
      let type: AdminNotification['type'] = 'order';
      let title = `Order ${order.orderNumber} ($${order.totalPrice.toFixed(2)})`;
      let message = `Status: ${order.status.replace(/_/g, ' ')} · ${order.shippingCity}`;

      if (order.status === 'FAILED_BILLING' || order.status === 'MANUAL_REVIEW') {
        type = 'alert';
        severity = order.status === 'FAILED_BILLING' ? 'error' : 'warning';
        title = `${order.status === 'FAILED_BILLING' ? 'Billing failed' : 'Review needed'}: ${order.orderNumber}`;
        message = order.lastErrorReason || `Order requires admin action (${order.shippingCity})`;
      } else if (order.status === 'SHIPPED' || order.status === 'DELIVERED') {
        type = 'shipping';
        severity = 'success';
        title = `Order ${order.orderNumber} ${order.status.toLowerCase()}`;
      } else if (order.status === 'CANCELLED') {
        severity = 'warning';
        title = `Order ${order.orderNumber} cancelled`;
      } else if (order.status === 'PENDING_HOLD') {
        title = `New order ${order.orderNumber} ($${order.totalPrice.toFixed(2)})`;
        message = `In 6h hold window · ${order.shippingCity}`;
      }

      items.push({
        id,
        type,
        severity,
        title,
        message,
        link: `/admin/orders/${order.id}`,
        createdAt: ts.toISOString(),
        read: isNotificationRead(id, ts, readState),
      });
    }

    for (const tx of failedTx) {
      const id = `billing:${tx.id}`;
      items.push({
        id,
        type: 'alert',
        severity: 'error',
        title: `Payment error on ${tx.order.orderNumber}`,
        message: tx.failureReason || `Failed charge of $${tx.amount.toFixed(2)}`,
        link: `/admin/orders/${tx.orderId}`,
        createdAt: tx.createdAt.toISOString(),
        read: isNotificationRead(id, tx.createdAt, readState),
      });
    }

    for (const req of pendingSourcing) {
      const id = `sourcing:${req.id}`;
      items.push({
        id,
        type: 'sourcing',
        severity: 'info',
        title: 'Pending product sourcing request',
        message: req.productUrl.slice(0, 72),
        link: '/admin/sourcing',
        createdAt: req.createdAt.toISOString(),
        read: isNotificationRead(id, req.createdAt, readState),
      });
    }

    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const sliced = items.slice(0, 20);
    const unreadCount = sliced.filter((n) => !n.read).length;

    return {
      items: sliced,
      unreadCount,
      lastReadAt: readState.lastReadAt ? readState.lastReadAt.toISOString() : null,
    };
  }

  async markRead(adminId: string, notificationId?: string): Promise<void> {
    if (!notificationId) {
      const nowIso = new Date().toISOString();
      await Promise.all([
        this.db.appSetting.upsert({
          where: { key: `${READ_AT_PREFIX}${adminId}` },
          update: { value: nowIso },
          create: { key: `${READ_AT_PREFIX}${adminId}`, value: nowIso },
        }),
        this.db.appSetting.deleteMany({
          where: { key: `${READ_IDS_PREFIX}${adminId}` },
        }),
      ]);
      return;
    }

    const state = await this.getReadState(adminId);
    state.readIds.add(notificationId);
    const nextIds = Array.from(state.readIds).slice(-MAX_READ_IDS);
    const serialized = JSON.stringify(nextIds);

    await this.db.appSetting.upsert({
      where: { key: `${READ_IDS_PREFIX}${adminId}` },
      update: { value: serialized },
      create: { key: `${READ_IDS_PREFIX}${adminId}`, value: serialized },
    });
  }
}

export const notificationService = new NotificationService();
