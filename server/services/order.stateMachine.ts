import { Order, OrderStatus, Prisma } from '@prisma/client';
import { prisma } from '../database/client.js';

/**
 * The one place that decides which order status changes are allowed.
 *
 * Every status write in the server goes through `transitionOrder`, which is a
 * compare-and-set: the row only changes if it is still in an allowed source
 * status when the UPDATE runs. Two workers, a webhook and an admin click can
 * race and at most one of them wins.
 */
const S = OrderStatus;

export const ORDER_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  // Unpaid. Only markOrderPaid (DS-14) moves an order out of here, and it is absent from
  // DISPATCHABLE_STATUSES, so the hold-buffer worker can never send an unpaid order to a supplier.
  [S.PENDING_PAYMENT]: [S.PENDING_HOLD, S.MANUAL_REVIEW, S.CANCELLED],
  // REFUNDED is reachable from every status a *paid* order can occupy (DS-37).
  // A refund can land at any point in the pipeline — before the hold expires,
  // while CJ is shipping — and Stripe's charge.refunded is what moves the order,
  // so a status that could not accept it would strand a genuinely refunded order.
  // PENDING_PAYMENT is deliberately excluded: nothing was ever captured.
  [S.PENDING_HOLD]: [S.PROCESSING, S.HOLD_EXPIRED, S.MANUAL_REVIEW, S.CANCELLED, S.REFUNDED],
  [S.HOLD_EXPIRED]: [S.PROCESSING, S.MANUAL_REVIEW, S.CANCELLED, S.REFUNDED],
  [S.PROCESSING]: [S.DISPATCHED_TO_SUPPLIER, S.FAILED_BILLING, S.MANUAL_REVIEW, S.CANCELLED, S.REFUNDED],
  [S.FAILED_BILLING]: [S.PROCESSING, S.MANUAL_REVIEW, S.CANCELLED, S.REFUNDED],
  [S.MANUAL_REVIEW]: [S.PROCESSING, S.SUPPLIER_PROCESSING, S.SHIPPED, S.DELIVERED, S.CANCELLED, S.REFUNDED],
  [S.DISPATCHED_TO_SUPPLIER]: [S.SUPPLIER_PROCESSING, S.SHIPPED, S.DELIVERED, S.CANCELLED, S.MANUAL_REVIEW, S.REFUNDED],
  [S.SUPPLIER_PROCESSING]: [S.SHIPPED, S.DELIVERED, S.CANCELLED, S.MANUAL_REVIEW, S.REFUNDED],
  [S.SHIPPED]: [S.DELIVERED, S.REFUNDED, S.MANUAL_REVIEW],
  [S.DELIVERED]: [S.REFUNDED],
  [S.CANCELLED]: [S.REFUNDED],
  [S.REFUNDED]: [],
};

/**
 * Statuses an order can be dispatched from. PROCESSING only counts when no dispatch holds the lock.
 * PENDING_PAYMENT is deliberately absent: an unpaid order is never dispatched.
 */
export const DISPATCHABLE_STATUSES: readonly OrderStatus[] = [
  S.PENDING_HOLD,
  S.HOLD_EXPIRED,
  S.PROCESSING,
  S.FAILED_BILLING,
  S.MANUAL_REVIEW,
];

/** A dispatch that has held the lock longer than this is treated as crashed (never auto-retried). */
export const DISPATCH_LOCK_STALE_MS = 10 * 60 * 1000;

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export function sourcesFor(to: OrderStatus): OrderStatus[] {
  return (Object.keys(ORDER_TRANSITIONS) as OrderStatus[]).filter((from) => canTransition(from, to));
}

export type TransitionResult =
  | { ok: true; order: Order }
  | { ok: false; current: OrderStatus | null; order: Order | null };

export interface TransitionOptions {
  /** Narrow the allowed source statuses (each must still be a legal transition). */
  from?: readonly OrderStatus[];
  /** Extra columns to write together with the status. */
  data?: Prisma.OrderUpdateManyMutationInput;
  /** Extra conditions the row must meet. Pass `dispatchLockedAt` to act on a locked row you own. */
  where?: Prisma.OrderWhereInput;
}

export async function transitionOrder(
  orderId: string,
  to: OrderStatus,
  opts: TransitionOptions = {}
): Promise<TransitionResult> {
  const legal = sourcesFor(to);
  const from = (opts.from ?? legal).filter((s) => legal.includes(s));

  const { count } =
    from.length === 0
      ? { count: 0 }
      : await prisma.order.updateMany({
          // Rows held by a dispatch are off limits unless the caller names the lock it owns.
          where: { dispatchLockedAt: null, ...opts.where, id: orderId, status: { in: [...from] } },
          data: { ...opts.data, status: to },
        });

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (count === 0 || !order) {
    return { ok: false, current: order?.status ?? null, order };
  }
  return { ok: true, order };
}

/**
 * Dispatch lock. Atomically moves a dispatchable order to PROCESSING and stamps
 * `dispatchLockedAt`. Returns the stamp (the lock token) or null if another
 * dispatch holds the order, it was already sent to a supplier, or its status
 * does not allow dispatch. The lock is never taken over automatically: an
 * order stuck in PROCESSING with a lock needs an admin to look at the supplier.
 */
export async function claimDispatch(
  orderId: string,
  now: Date = new Date()
): Promise<{ lockedAt: Date; order: Order } | null> {
  const { count } = await prisma.order.updateMany({
    where: {
      id: orderId,
      status: { in: [...DISPATCHABLE_STATUSES] },
      dispatchLockedAt: null,
      supplierOrderId: null,
    },
    data: { status: OrderStatus.PROCESSING, dispatchLockedAt: now },
  });
  if (count === 0) return null;
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  return order ? { lockedAt: now, order } : null;
}

/** Finish a dispatch the caller holds the lock for: write the outcome status and release the lock. */
export async function finishDispatch(
  orderId: string,
  lockedAt: Date,
  to: OrderStatus,
  data: Prisma.OrderUpdateManyMutationInput = {}
): Promise<TransitionResult> {
  return transitionOrder(orderId, to, {
    from: [OrderStatus.PROCESSING],
    where: { dispatchLockedAt: lockedAt },
    data: { ...data, dispatchLockedAt: null },
  });
}

/** True when a dispatch lock is old enough that the dispatch must have crashed. */
export function isDispatchLockStale(lockedAt: Date | null, now: Date = new Date()): boolean {
  return lockedAt !== null && now.getTime() - lockedAt.getTime() > DISPATCH_LOCK_STALE_MS;
}
