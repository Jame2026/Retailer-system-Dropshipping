import type Stripe from 'stripe';
import { Prisma } from '@prisma/client';
import { prisma } from '../database/client.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { getStripe } from '../integrations/stripe/stripe.client.js';
import { getPaymentSettings } from './paymentSettings.service.js';

/**
 * Read models for the admin Payments screens (DS-37).
 *
 * Money is reported in integer cents throughout. `Order.totalPrice` is still a
 * Float in the schema (DS-36), so it is converted once, here, and never used
 * for arithmetic.
 */

export const WEBHOOK_EVENTS = [
  'payment_intent.succeeded',
  'payment_intent.payment_failed',
  'payment_intent.processing',
  'charge.refunded',
  'charge.dispute.created',
  'charge.dispute.closed',
];

export interface PaymentListParams {
  status?: string;
  from?: string;
  to?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export function toCents(amount: number | null | undefined): number {
  return Math.round((amount ?? 0) * 100);
}

function buildWhere(params: PaymentListParams): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = {
    // A "payment" is an order Stripe was asked to charge, or one already captured.
    OR: [{ paymentIntentId: { not: null } }, { paidAmountCents: { not: null } }],
  };

  if (params.status) where.financialStatus = params.status;

  const createdAt: Prisma.DateTimeFilter = {};
  if (params.from) createdAt.gte = new Date(params.from);
  if (params.to) createdAt.lte = new Date(`${params.to.slice(0, 10)}T23:59:59.999Z`);
  if (createdAt.gte || createdAt.lte) where.createdAt = createdAt;

  if (params.search?.trim()) {
    const q = params.search.trim();
    where.AND = [
      {
        OR: [
          { orderNumber: { contains: q, mode: 'insensitive' } },
          { customerEmail: { contains: q, mode: 'insensitive' } },
          { paymentIntentId: { contains: q, mode: 'insensitive' } },
        ],
      },
    ];
  }
  return where;
}

export async function listPayments(params: PaymentListParams) {
  const page = Math.max(params.page ?? 1, 1);
  const limit = Math.min(Math.max(params.limit ?? 20, 1), 100);
  const where = buildWhere(params);

  const [rows, total, statusGroups] = await Promise.all([
    prisma.order.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, orderNumber: true, customerEmail: true, currency: true,
        totalPrice: true, paidAmountCents: true, refundedAmountCents: true,
        financialStatus: true, status: true, paymentIntentId: true,
        disputeStatus: true, paidAt: true, createdAt: true,
      },
    }),
    prisma.order.count({ where }),
    prisma.order.groupBy({ by: ['financialStatus'], where: buildWhere({}), _count: { id: true } }),
  ]);

  return {
    payments: rows.map((row) => ({
      id: row.id,
      orderNumber: row.orderNumber,
      customerEmail: row.customerEmail,
      currency: row.currency,
      amountCents: row.paidAmountCents ?? toCents(row.totalPrice),
      refundedCents: row.refundedAmountCents,
      financialStatus: row.financialStatus,
      orderStatus: row.status,
      paymentIntentId: row.paymentIntentId,
      disputeStatus: row.disputeStatus,
      paidAt: row.paidAt,
      createdAt: row.createdAt,
    })),
    pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) },
    statusCounts: Object.fromEntries(statusGroups.map((g) => [g.financialStatus, g._count.id])),
  };
}

export async function listDisputes() {
  const rows = await prisma.order.findMany({
    where: { disputeStatus: { not: null } },
    orderBy: { disputedAt: 'desc' },
    select: {
      id: true, orderNumber: true, customerEmail: true, currency: true,
      paidAmountCents: true, totalPrice: true, disputeStatus: true,
      disputeReason: true, disputedAt: true, paymentIntentId: true,
    },
  });
  return rows.map((row) => ({
    id: row.id,
    orderNumber: row.orderNumber,
    customerEmail: row.customerEmail,
    currency: row.currency,
    amountCents: row.paidAmountCents ?? toCents(row.totalPrice),
    disputeStatus: row.disputeStatus,
    disputeReason: row.disputeReason,
    disputedAt: row.disputedAt,
    paymentIntentId: row.paymentIntentId,
  }));
}

export async function webhookInfo() {
  const settings = await getPaymentSettings();
  const last = await prisma.webhookEvent.findFirst({
    where: { provider: 'stripe' },
    orderBy: { receivedAt: 'desc' },
    select: { eventId: true, type: true, receivedAt: true },
  });
  return {
    url: `${env.APP_URL.replace(/\/+$/, '')}/webhooks/stripe`,
    events: WEBHOOK_EVENTS,
    signingSecretSet: settings.webhookSecret.length > 0,
    signingSecretSource: settings.sources.webhookSecret,
    lastEvent: last,
  };
}

export interface ConnectionResult {
  ok: boolean;
  accountId: string | null;
  livemode: boolean | null;
  mode: 'test' | 'live';
  error: string | null;
}

/** Prove the saved secret key works, and report which mode Stripe says it is in. */
export async function testStripeConnection(): Promise<ConnectionResult> {
  const settings = await getPaymentSettings();
  try {
    const stripe = await getStripe();
    // retrieveCurrent is "the account this key belongs to" — the whole point of
    // the check, since a key for the wrong account fails here rather than at checkout.
    const [account, balance] = await Promise.all([
      stripe.accounts.retrieveCurrent(),
      stripe.balance.retrieve(),
    ]);
    return {
      ok: true,
      accountId: account.id,
      livemode: balance.livemode,
      mode: settings.mode,
      error: null,
    };
  } catch (error) {
    const message = (error as Stripe.errors.StripeError).message || 'Stripe did not accept the key.';
    logger.warn({ err: message, mode: settings.mode }, 'Stripe test connection failed');
    return { ok: false, accountId: null, livemode: null, mode: settings.mode, error: message };
  }
}
