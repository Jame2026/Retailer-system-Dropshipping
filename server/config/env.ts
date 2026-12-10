import dotenv from 'dotenv';
import { z } from 'zod';
import { jwtSecretProblem } from './secrets.js';

// Local dev: the .env file wins over stray machine variables.
// Production: real environment variables win (12-factor), so a baked-in .env cannot hide them.
dotenv.config({ override: process.env.NODE_ENV !== 'production' });

const boolFromEnv = (defaultValue: boolean) =>
  z
    .string()
    .optional()
    .transform((v) =>
      v === undefined || v === '' ? defaultValue : !['false', '0', 'no', 'off'].includes(v.toLowerCase())
    );

// ── Database ──
// The flat DB_* variables are the single source of truth. Prisma still needs a
// literal DATABASE_URL, so it is derived below. An explicit DATABASE_URL wins,
// which keeps hosted pooler URLs (Supabase/Neon) working unchanged.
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
    PORT: z.coerce.number().default(4000),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    APP_URL: z.string().url().default('http://localhost:4000'),
    STORE_URL: z.string().url().default('http://localhost:5173'),
    STRIPE_SECRET_KEY: z.string().optional().default(''),
    STRIPE_WEBHOOK_SECRET: z.string().optional().default(''),
    DEMO_PAYMENTS_ENABLED: boolFromEnv(false),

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
    // Public order routes: creating orders is stricter than pricing a cart.
    RATE_LIMIT_CHECKOUT_WINDOW_SEC: z.coerce.number().int().default(600),
    RATE_LIMIT_CHECKOUT_MAX: z.coerce.number().int().default(10),
    RATE_LIMIT_PRICE_CART_MAX: z.coerce.number().int().default(120),

    // How many reverse proxies sit in front of the API (0 = none). Never use 	rue.
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  })
  .merge(dbSchema)
  .superRefine((cfg, ctx) => {
    if (cfg.NODE_ENV !== 'production') return;
    const problem = jwtSecretProblem(cfg.JWT_SECRET);
    if (problem) ctx.addIssue({ code: 'custom', path: ['JWT_SECRET'], message: problem });
  });

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('❌ Invalid environment variables configuration:');
  console.error(parsedEnv.error.format());
  throw new Error('Environment configuration validation failed');
}

const databaseUrl = (process.env.DATABASE_URL || '').trim() || buildDatabaseUrl(parsedEnv.data);

// PrismaClient reads DATABASE_URL straight from process.env, so resolve it once
// here and let every consumer (client, seed script, CLI wrapper) share it.
process.env.DATABASE_URL = databaseUrl;
if (!process.env.DIRECT_URL) process.env.DIRECT_URL = databaseUrl;

export const env = {
  ...parsedEnv.data,
  DATABASE_URL: databaseUrl,
  DIRECT_URL: process.env.DIRECT_URL,
};
