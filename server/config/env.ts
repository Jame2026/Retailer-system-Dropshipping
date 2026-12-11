import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ override: true });

const boolFromEnv = (defaultValue: boolean) =>
  z
    .string()
    .optional()
    .transform((v) =>
      v === undefined || v === '' ? defaultValue : !['false', '0', 'no', 'off'].includes(v.toLowerCase())
    );

const dbSchema = z.object({
  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.coerce.number().int().positive().default(5432),
  DB_USER: z.string().default('postgres'),
  DB_PASSWORD: z.string().default(''),
  DB_NAME: z.string().default('retailer_dropshipping'),
  DB_SSLMODE: z.enum(['disable', 'require', 'verify-ca', 'verify-full']).default('disable'),
  DB_MAX_OPEN_CONNS: z.coerce.number().int().positive().default(20),
  DB_MAX_IDLE_CONNS: z.coerce.number().int().min(0).default(10),
  DB_CONN_MAX_LIFETIME: z.string().default('30m'),
});

export type DbConfig = z.infer<typeof dbSchema>;

/** Build a libpq URL from the flat DB_* variables. */
export function buildDatabaseUrl(db: DbConfig): string {
  const user = encodeURIComponent(db.DB_USER);
  const auth = db.DB_PASSWORD ? `:${encodeURIComponent(db.DB_PASSWORD)}` : '';
  const ssl = db.DB_SSLMODE === 'disable' ? '' : `&sslmode=${db.DB_SSLMODE}`;
  return `postgresql://${user}${auth}@${db.DB_HOST}:${db.DB_PORT}/${db.DB_NAME}?schema=public&connection_limit=${db.DB_MAX_OPEN_CONNS}${ssl}`;
}

const envSchema = z
  .object({
    PORT: z.coerce.number().default(4001),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    APP_URL: z.string().url().default('http://localhost:4001'),

    // Optional explicit overrides; normally derived from DB_* above.
    DATABASE_URL: z.string().optional(),
    DIRECT_URL: z.string().optional(),

    REDIS_HOST: z.string().default('127.0.0.1'),
    REDIS_PORT: z.coerce.number().default(6379),
    REDIS_PASSWORD: z.string().optional(),

    JWT_SECRET: z.string().min(8, 'JWT_SECRET must be at least 8 characters'),
    JWT_EXPIRES_IN: z.string().default('7d'),

    CJ_API_EMAIL: z.string().email().optional().or(z.literal('')),
    CJ_API_KEY: z.string().min(1, 'CJ_API_KEY is required'),
    CJ_BASE_URL: z.string().url().default('https://developers.cjdropshipping.com/api2.0/v1'),
    CJ_SANDBOX_MODE: boolFromEnv(false),
    // Secret CJ signs webhook pushes with (your CJ openId). Falls back to the openId the CJ client fetched.
    CJ_WEBHOOK_OPEN_ID: z.string().optional().default(''),

    ZENDROP_API_KEY: z.string().optional().or(z.literal('')),
    ZENDROP_BASE_URL: z.string().url().default('https://api.zendrop.com/v1'),

    // Stripe (DS-15/DS-17). Optional so the app still boots without payment keys;
    STRIPE_SECRET_KEY: z.string().default(''),
    STRIPE_WEBHOOK_SECRET: z.string().default(''),
    // 32 bytes, base64. Seals the Stripe secrets the admin panel stores in
    // payment_settings (DS-37). Unset, the store falls back to the two
    // variables above. Generate: npm run payments:key --prefix server
    PAYMENT_SETTINGS_ENCRYPTION_KEY: z.string().default(''),

    GOOGLE_CLIENT_ID: z.string().default(''),
    GOOGLE_CLIENT_SECRET: z.string().default(''),

    CORS_ORIGINS: z.string().default(''),

    HOLD_BUFFER_HOURS: z.coerce.number().default(6),
    DEFAULT_MARKUP_MULTIPLIER: z.coerce.number().default(2.5),
    DEFAULT_SHIPPING_BUFFER_USD: z.coerce.number().default(3.0),

    OTP_ISSUER: z.string().default('Retailer Dropshipping Admin'),
    OTP_LENGTH: z.coerce.number().int().min(4).max(8).default(6),
    OTP_STEP_SECONDS: z.coerce.number().int().min(15).max(120).default(30),
    OTP_WINDOW_STEPS: z.coerce.number().int().min(0).max(2).default(1),
    OTP_SESSION_TTL_MINUTES: z.coerce.number().int().min(1).max(30).default(5),
    AUTH_REQUIRE_OTP: boolFromEnv(true),

    RATE_LIMIT_API_WINDOW_SEC: z.coerce.number().int().default(900),
    RATE_LIMIT_API_MAX: z.coerce.number().int().default(600),
    RATE_LIMIT_LOGIN_WINDOW_SEC: z.coerce.number().int().default(900),
    RATE_LIMIT_LOGIN_MAX: z.coerce.number().int().default(8),
    RATE_LIMIT_OTP_WINDOW_SEC: z.coerce.number().int().default(900),
    RATE_LIMIT_OTP_MAX: z.coerce.number().int().default(6),
    RATE_LIMIT_CHECKOUT_WINDOW_SEC: z.coerce.number().int().default(600),
    RATE_LIMIT_CHECKOUT_MAX: z.coerce.number().int().default(10),
    RATE_LIMIT_PRICE_CART_MAX: z.coerce.number().int().default(120),

    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    DEMO_PAYMENTS_ENABLED: boolFromEnv(false),
  })
  .merge(dbSchema);

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('❌ Invalid environment variables configuration:');
  console.error(parsedEnv.error.format());
  throw new Error('Environment configuration validation failed');
}

const databaseUrl = (process.env.DATABASE_URL || '').trim() || buildDatabaseUrl(parsedEnv.data);

process.env.DATABASE_URL = databaseUrl;
if (!process.env.DIRECT_URL) process.env.DIRECT_URL = databaseUrl;

export const env = {
  ...parsedEnv.data,
  DATABASE_URL: databaseUrl,
  DIRECT_URL: process.env.DIRECT_URL,
};
