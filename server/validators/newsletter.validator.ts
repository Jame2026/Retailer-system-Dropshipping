import { z } from 'zod';

/** Newsletter sign-up (DS-56). */

export const subscribeSchema = z.object({
  email: z
    .string('Please enter your email.')
    .trim()
    .toLowerCase()
    .min(1, 'Please enter your email.')
    .max(254, 'That email is too long.')
    .email('Please enter a valid email address.'),
  /** Bot trap: a field people never see. Anything in it means a script filled the form. */
  website: z.string().max(200).optional(),
});

export type SubscribeInput = z.infer<typeof subscribeSchema>;

export const listSubscribersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(120).optional(),
});

export const subscriberIdParamSchema = z.object({ id: z.string().uuid('Invalid subscriber id') });
