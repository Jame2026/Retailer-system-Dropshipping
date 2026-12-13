import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email is required').pipe(z.email('Valid email is required').max(254)),
  password: z.string().min(1, 'Password is required').max(200),
  portal: z.enum(['admin', 'storefront']).optional(),
});

const otpCodeSchema = z.string().regex(/^\d{4,8}$/, 'OTP must be a 4-8 digit code');

export const verifyOtpSchema = z.object({
  otpSession: z.string().min(1, 'OTP session is required'),
  otp: otpCodeSchema,
});

export const setup2faSchema = z.object({
  setupToken: z.string().min(1, 'Setup token is required'),
});

export const enable2faSchema = z.object({
  setupToken: z.string().min(1, 'Setup token is required'),
  otp: otpCodeSchema,
});

export const disable2faSchema = z.object({
  otp: otpCodeSchema,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required').max(200),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(200)
      .refine((v) => /[a-zA-Z]/.test(v) && /\d/.test(v), {
        message: 'New password must contain letters and numbers',
      }),
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    message: 'New password must differ from the current password',
    path: ['newPassword'],
  });

export const reset2faSchema = z.object({
  password: z.string().min(1, 'Password is required').max(200),
});

export const updateAvatarSchema = z.object({
  avatarUrl: z
    .string()
    .regex(
      /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/,
      'avatarUrl must be a base64 image data URL (png, jpeg, webp or gif)'
    )
    .max(700_000, 'Avatar image is too large — the maximum is 500KB'),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
});

export const googleLoginSchema = z.object({
  credential: z.string().min(1, 'Google credential is required').max(8192),
});

export const updateSettingsSchema = z
  .object({
    'auth.otpLength': z.number().int().min(4).max(8),
    'auth.otpStepSeconds': z.number().int().min(15).max(120),
    'auth.otpWindowSteps': z.number().int().min(0).max(2),
    'auth.otpSessionTtlMinutes': z.number().int().min(1).max(30),
    'auth.requireOtp': z.boolean(),
    'rateLimit.api.windowSec': z.number().int().min(10).max(86400),
    'rateLimit.api.max': z.number().int().min(1).max(100000),
    'rateLimit.login.windowSec': z.number().int().min(10).max(86400),
    'rateLimit.login.max': z.number().int().min(1).max(100000),
    'rateLimit.otp.windowSec': z.number().int().min(10).max(86400),
    'rateLimit.otp.max': z.number().int().min(1).max(100000),
  })
  .strict()
  .partial();

export const STAFF_ROLES = ['superadmin', 'operator', 'support'] as const;

export const registerStaffSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Valid email is required').max(254)),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(200)
    .refine((v) => /[a-zA-Z]/.test(v) && /\d/.test(v), {
      message: 'Password must contain letters and numbers',
    }),
  name: z.string().trim().min(1, 'Name is required').max(100),
  role: z.enum(STAFF_ROLES).default('operator'),
});

export const customerRegisterSchema = z.object({
  email: z.string().trim().pipe(z.email('Valid email is required')),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  name: z.string().trim().min(1, 'Name is required').max(120),
});

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
