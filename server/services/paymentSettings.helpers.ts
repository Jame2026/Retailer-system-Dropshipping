import type { PaymentSettings } from '@prisma/client';
import { env } from '../config/env.js';
import { createHttpError } from './reorder.helpers.js';
import { mask, tryOpen, isEncryptionConfigured } from '../utils/secretBox.js';

/** The only provider today; the table is keyed by it so a second one can be added later. */
export const PAYMENT_PROVIDER = 'stripe';

export type PaymentModeValue = 'test' | 'live';
export type SettingSource = 'database' | 'env' | 'unset';

export interface ResolvedPaymentSettings {
  mode: PaymentModeValue;
  enabled: boolean;
  currency: string;
  statementDescriptor: string | null;
  publishableKey: string;
  secretKey: string;
  webhookSecret: string;
  sources: Record<'publishableKey' | 'secretKey' | 'webhookSecret', SettingSource>;
  updatedBy: string | null;
  updatedAt: Date | null;
}

export interface SecretView {
  isSet: boolean;
  masked: string;
  source: SettingSource;
}

export interface MaskedPaymentSettings {
  provider: string;
  mode: PaymentModeValue;
  enabled: boolean;
  currency: string;
  statementDescriptor: string | null;
  publishableKey: string;
  secretKey: SecretView;
  webhookSecret: SecretView;
  encryptionConfigured: boolean;
  updatedBy: string | null;
  updatedAt: string | null;
}

const PREFIXES: Record<PaymentModeValue, { secret: string; publishable: string }> = {
  test: { secret: 'sk_test_', publishable: 'pk_test_' },
  live: { secret: 'sk_live_', publishable: 'pk_live_' },
};

/** Guess the mode from a secret key, so an .env-only install reports the truth. */
export function modeOfKey(secretKey: string): PaymentModeValue {
  return secretKey.trim().startsWith('sk_live_') ? 'live' : 'test';
}

/**
 * Reject a key that does not belong to the mode it is being saved under.
 * Catching this here is what stops a live key going in while the banner still
 * says TEST, which is the mistake that charges real cards by accident.
 */
export function assertKeyShape(
  mode: PaymentModeValue,
  keys: { publishableKey?: string; secretKey?: string; webhookSecret?: string }
): void {
  const want = PREFIXES[mode];

  const secret = keys.secretKey?.trim();
  if (secret && !secret.startsWith(want.secret)) {
    throw createHttpError(
      `In ${mode} mode the secret key must start with ${want.secret}. Restricted keys (rk_) are not supported.`,
      400
    );
  }

  const publishable = keys.publishableKey?.trim();
  if (publishable && !publishable.startsWith(want.publishable)) {
    throw createHttpError(`In ${mode} mode the publishable key must start with ${want.publishable}.`, 400);
  }

  const webhook = keys.webhookSecret?.trim();
  if (webhook && !webhook.startsWith('whsec_')) {
    throw createHttpError('The webhook signing secret must start with whsec_.', 400);
  }
}

/** What the store uses when no row has been saved yet: exactly today's .env behaviour. */
export function settingsFromEnv(): ResolvedPaymentSettings {
  const secretKey = env.STRIPE_SECRET_KEY.trim();
  const webhookSecret = env.STRIPE_WEBHOOK_SECRET.trim();
  return {
    mode: modeOfKey(secretKey),
    enabled: secretKey.length > 0,
    currency: 'USD',
    statementDescriptor: null,
    publishableKey: '',
    secretKey,
    webhookSecret,
    sources: {
      publishableKey: 'unset',
      secretKey: secretKey ? 'env' : 'unset',
      webhookSecret: webhookSecret ? 'env' : 'unset',
    },
    updatedBy: null,
    updatedAt: null,
  };
}

/** Merge a saved row over the .env fallback, field by field. The database wins where it has a value. */
export function resolveSettings(row: PaymentSettings | null): ResolvedPaymentSettings {
  const fallback = settingsFromEnv();
  if (!row) return fallback;

  const dbSecret = tryOpen(row.secretKeyEncrypted);
  const dbWebhook = tryOpen(row.webhookSecretEncrypted);
  const publishable = row.publishableKey.trim();

  return {
    mode: row.mode === 'LIVE' ? 'live' : 'test',
    enabled: row.enabled,
    currency: row.currency,
    statementDescriptor: row.statementDescriptor,
    publishableKey: publishable,
    secretKey: dbSecret ?? fallback.secretKey,
    webhookSecret: dbWebhook ?? fallback.webhookSecret,
    sources: {
      publishableKey: publishable ? 'database' : 'unset',
      secretKey: dbSecret ? 'database' : fallback.sources.secretKey,
      webhookSecret: dbWebhook ? 'database' : fallback.sources.webhookSecret,
    },
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt,
  };
}

function secretView(value: string, source: SettingSource): SecretView {
  return { isSet: value.length > 0, masked: mask(value), source };
}

/** The only shape an endpoint may return. No branch of this function emits a secret. */
export function toMasked(settings: ResolvedPaymentSettings): MaskedPaymentSettings {
  return {
    provider: PAYMENT_PROVIDER,
    mode: settings.mode,
    enabled: settings.enabled,
    currency: settings.currency,
    statementDescriptor: settings.statementDescriptor,
    publishableKey: settings.publishableKey,
    secretKey: secretView(settings.secretKey, settings.sources.secretKey),
    webhookSecret: secretView(settings.webhookSecret, settings.sources.webhookSecret),
    encryptionConfigured: isEncryptionConfigured(),
    updatedBy: settings.updatedBy,
    updatedAt: settings.updatedAt ? settings.updatedAt.toISOString() : null,
  };
}
