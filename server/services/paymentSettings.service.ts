import { PaymentMode, Prisma } from '@prisma/client';
import { prisma } from '../database/client.js';
import { logger } from '../utils/logger.js';
import { seal } from '../utils/secretBox.js';
import { createHttpError } from './reorder.helpers.js';
import {
  PAYMENT_PROVIDER,
  type MaskedPaymentSettings,
  type PaymentModeValue,
  type ResolvedPaymentSettings,
  assertKeyShape,
  resolveSettings,
  toMasked,
} from './paymentSettings.helpers.js';

/**
 * Stripe settings from the database, with .env as the fallback (DS-37).
 *
 * Everything that talks to Stripe reads through here, so one save changes the
 * keys for checkout, the webhook and the admin tools at once. The cache is tiny
 * and explicitly invalidated on write rather than waiting out a TTL, because a
 * key that has just been rotated must not be used for even one more request.
 */

export interface PaymentSettingsInput {
  mode?: PaymentModeValue;
  enabled?: boolean;
  currency?: string;
  statementDescriptor?: string | null;
  publishableKey?: string;
  /** Empty or absent means "keep what is stored". */
  secretKey?: string;
  webhookSecret?: string;
}

export interface SettingsActor {
  adminId: string;
  email: string;
}

let cached: ResolvedPaymentSettings | null = null;

/** Listeners that must drop their own derived state when the settings change. */
const onChange: Array<() => void> = [];

export function onPaymentSettingsChanged(fn: () => void): void {
  onChange.push(fn);
}

export function invalidatePaymentSettings(): void {
  cached = null;
  for (const fn of onChange) fn();
}

export async function getPaymentSettings(): Promise<ResolvedPaymentSettings> {
  if (cached) return cached;
  let row = null;
  try {
    row = await prisma.paymentSettings.findUnique({ where: { provider: PAYMENT_PROVIDER } });
  } catch (error) {
    // A missing table or an unreachable database must not take checkout down:
    // fall back to .env, which is what the store ran on before DS-37.
    logger.error({ err: (error as Error).message }, 'Could not read payment_settings — using .env fallback');
  }
  cached = resolveSettings(row);
  return cached;
}

export async function getMaskedPaymentSettings(): Promise<MaskedPaymentSettings> {
  return toMasked(await getPaymentSettings());
}

/** Reject a combination that would leave checkout broken or charging under the wrong mode. */
function assertCoherent(next: ResolvedPaymentSettings): void {
  if (!next.enabled) return;
  if (!next.secretKey) throw createHttpError('Add a secret key before switching payments on.', 400);
  if (!next.publishableKey) {
    throw createHttpError('Add a publishable key before switching payments on — the checkout form needs it.', 400);
  }
  assertKeyShape(next.mode, { secretKey: next.secretKey, publishableKey: next.publishableKey });
}

/**
 * Write the settings. An absent or empty secret keeps the stored one, so the
 * admin form never has to round-trip a secret in order to change the currency.
 */
export async function savePaymentSettings(
  input: PaymentSettingsInput,
  actor: SettingsActor
): Promise<{ before: ResolvedPaymentSettings; after: ResolvedPaymentSettings }> {
  const before = await getPaymentSettings();
  const mode = input.mode ?? before.mode;

  const secretKey = input.secretKey?.trim() || '';
  const webhookSecret = input.webhookSecret?.trim() || '';
  const publishableKey = input.publishableKey?.trim() ?? before.publishableKey;

  assertKeyShape(mode, { secretKey, webhookSecret, publishableKey });

  // Checked against what the row *will* say, before anything is written, so a
  // rejected save leaves the stored settings exactly as they were.
  const enabled = input.enabled ?? before.enabled;
  assertCoherent({
    ...before,
    mode,
    enabled,
    publishableKey,
    secretKey: secretKey || before.secretKey,
  });

  const data: Prisma.PaymentSettingsUncheckedCreateInput = {
    provider: PAYMENT_PROVIDER,
    mode: mode === 'live' ? PaymentMode.LIVE : PaymentMode.TEST,
    enabled,
    currency: (input.currency ?? before.currency).toUpperCase(),
    statementDescriptor: input.statementDescriptor ?? before.statementDescriptor,
    publishableKey,
    updatedBy: actor.email,
  };
  if (secretKey) data.secretKeyEncrypted = seal(secretKey);
  if (webhookSecret) data.webhookSecretEncrypted = seal(webhookSecret);

  const row = await prisma.paymentSettings.upsert({
    where: { provider: PAYMENT_PROVIDER },
    create: data,
    update: { ...data, provider: undefined },
  });

  const after = resolveSettings(row);
  invalidatePaymentSettings();
  cached = after;

  logger.info(
    {
      actor: actor.email,
      mode: after.mode,
      enabled: after.enabled,
      secretKeyChanged: Boolean(secretKey),
      webhookSecretChanged: Boolean(webhookSecret),
    },
    'Payment settings saved'
  );

  return { before, after };
}
