import { z } from 'zod';

/** Zod schemas for the admin Payments API (DS-37). */

const optionalSecret = z
  .string()
  .trim()
  .max(255)
  .optional()
  // An empty field in the form means "keep the stored secret", never "clear it".
  .transform((v) => (v ? v : undefined));

export const updatePaymentSettingsSchema = z.object({
  mode: z.enum(['test', 'live']).optional(),
  enabled: z.boolean().optional(),
  currency: z
    .string()
    .trim()
    .length(3, 'Use a 3-letter currency code.')
    .regex(/^[A-Za-z]{3}$/, 'Use a 3-letter currency code.')
    .optional(),
  // Sent as statement_descriptor_suffix: Stripe errors on a plain
  // statement_descriptor for card charges. 22 is the limit for the whole
  // descriptor, so a long account prefix can still push this over — Stripe's
  // own error is surfaced when it does.
  statementDescriptor: z
    .string()
    .trim()
    .max(22, 'Stripe allows at most 22 characters on a statement.')
    .nullish(),
  publishableKey: z.string().trim().max(255).optional(),
  secretKey: optionalSecret,
  webhookSecret: optionalSecret,
  /** Must be the literal "LIVE" when this save switches the store into live mode. */
  confirmLive: z.string().optional(),
});

export type UpdatePaymentSettingsInput = z.infer<typeof updatePaymentSettingsSchema>;

export const listPaymentsSchema = z.object({
  status: z.string().trim().max(40).optional(),
  from: z.string().trim().max(40).optional(),
  to: z.string().trim().max(40).optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const refundSchema = z
  .object({
    /** Omit (or send full: true) to refund everything still refundable. */
    amountCents: z.number().int().min(1).max(100_000_000).optional(),
    full: z.boolean().optional(),
  })
  .refine((v) => v.full === true || typeof v.amountCents === 'number', {
    message: 'Send an amountCents, or full: true to refund the whole remaining amount.',
  });

export const orderIdParamSchema = z.string().uuid('A valid order id is required.');
