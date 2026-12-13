import dotenv from 'dotenv';
import { z } from 'zod';
import { jwtSecretProblem, MIN_JWT_SECRET_LENGTH } from './secrets.js';

dotenv.config({
  override: !process.env.NODE_ENV || process.env.NODE_ENV === 'development',
});

const FALSY_VALUES = new Set(['false', '0', 'no', 'off']);

const boolFromEnv = (defaultValue: boolean) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v === '' ? defaultValue : !FALSY_VALUES.has(v.toLowerCase())));

const numberWithDefault = (defaultValue: number) => z.coerce.number().default(defaultValue);
const intWithDefault = (defaultValue: number) => z.coerce.number().int().default(defaultValue);
const positiveInt = (defaultValue: number) => z.coerce.number().int().positive().default(defaultValue);
const boundedInt = (defaultValue: number, min: number, max = Number.MAX_SAFE_INTEGER) =>
  z.coerce.number().int().min(min).max(max).default(defaultValue);
const stringWithDefault = (defaultValue = '') => z.string().default(defaultValue);
const urlWithDefault = (defaultValue: string) => z.url().default(defaultValue);
const optionalOrEmpty = (schema: z.ZodType<string> = z.string()) => schema.optional().or(z.literal(''));

const dbSchema = z.object({
  DB_HOST: stringWithDefault('localhost'),
  DB_PORT: positiveInt(5432),
  DB_USER: stringWithDefault('postgres'),
  DB_PASSWORD: stringWithDefault(),
  DB_NAME: stringWithDefault('retailer_dropshipping'),
  DB_SSLMODE: z.enum(['disable', 'require', 'verify-ca', 'verify-full']).default('disable'),
  DB_MAX_OPEN_CONNS: positiveInt(20),
  DB_MAX_IDLE_CONNS: boundedInt(10, 0),
  DB_CONN_MAX_LIFETIME: stringWithDefault('30m'),
});

const serverSchema = z.object({
  PORT: numberWithDefault(4001),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  APP_URL: urlWithDefault('http://localhost:4001'),
  CORS_ORIGINS: stringWithDefault(),
  TRUST_PROXY: boundedInt(0, 0),
  DATABASE_URL: z.string().optional(),
  DIRECT_URL: z.string().optional(),
});

const redisSchema = z.object({
  REDIS_HOST: stringWithDefault('127.0.0.1'),
  REDIS_PORT: numberWithDefault(6379),
  REDIS_PASSWORD: z.string().optional(),
});

const authSchema = z.object({
  JWT_SECRET: z
    .string()
    .min(MIN_JWT_SECRET_LENGTH, `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters`),
  JWT_EXPIRES_IN: stringWithDefault('7d'),
  GOOGLE_CLIENT_ID: stringWithDefault(),
  GOOGLE_CLIENT_SECRET: stringWithDefault(),
  OTP_ISSUER: stringWithDefault('Retailer Dropshipping Admin'),
  OTP_LENGTH: boundedInt(6, 4, 8),
  OTP_STEP_SECONDS: boundedInt(30, 15, 120),
  OTP_WINDOW_STEPS: boundedInt(1, 0, 2),
  OTP_SESSION_TTL_MINUTES: boundedInt(5, 1, 30),
  AUTH_REQUIRE_OTP: boolFromEnv(true),
});

const supplierSchema = z.object({
  CJ_API_EMAIL: optionalOrEmpty(z.email()),
  CJ_API_KEY: z.string().min(1, 'CJ_API_KEY is required'),
  CJ_BASE_URL: urlWithDefault('https://developers.cjdropshipping.com/api2.0/v1'),
  CJ_SANDBOX_MODE: boolFromEnv(false),
  CJ_WEBHOOK_OPEN_ID: stringWithDefault(),
  ZENDROP_API_KEY: optionalOrEmpty(),
  ZENDROP_BASE_URL: urlWithDefault('https://api.zendrop.com/v1'),
});

const paymentSchema = z.object({
  STRIPE_SECRET_KEY: stringWithDefault(),
  STRIPE_WEBHOOK_SECRET: stringWithDefault(),
  PAYMENT_SETTINGS_ENCRYPTION_KEY: stringWithDefault(),
  DEMO_PAYMENTS_ENABLED: boolFromEnv(false),
});

const businessSchema = z.object({
  HOLD_BUFFER_HOURS: numberWithDefault(6),
  DEFAULT_MARKUP_MULTIPLIER: numberWithDefault(2.5),
  DEFAULT_SHIPPING_BUFFER_USD: numberWithDefault(3),
});

const rateLimitSchema = z.object({
  RATE_LIMIT_API_WINDOW_SEC: intWithDefault(900),
  RATE_LIMIT_API_MAX: intWithDefault(600),
  RATE_LIMIT_LOGIN_WINDOW_SEC: intWithDefault(900),
  RATE_LIMIT_LOGIN_MAX: intWithDefault(8),
  RATE_LIMIT_REGISTER_WINDOW_SEC: intWithDefault(900),
  RATE_LIMIT_REGISTER_MAX: intWithDefault(5),
  RATE_LIMIT_OTP_WINDOW_SEC: intWithDefault(900),
  RATE_LIMIT_OTP_MAX: intWithDefault(6),
  RATE_LIMIT_CHECKOUT_WINDOW_SEC: intWithDefault(600),
  RATE_LIMIT_CHECKOUT_MAX: intWithDefault(10),
  RATE_LIMIT_PRICE_CART_MAX: intWithDefault(120),
});

const envSchema = z
  .object({
    ...serverSchema.shape,
    ...dbSchema.shape,
    ...redisSchema.shape,
    ...authSchema.shape,
    ...supplierSchema.shape,
    ...paymentSchema.shape,
    ...businessSchema.shape,
    ...rateLimitSchema.shape,
  })
  .superRefine((cfg, ctx) => {
    if (cfg.NODE_ENV !== 'production') return;
    const problem = jwtSecretProblem(cfg.JWT_SECRET);
    if (problem) ctx.addIssue({ code: 'custom', path: ['JWT_SECRET'], message: problem });
  });

export type DbConfig = z.infer<typeof dbSchema>;

export function buildDatabaseUrl(db: DbConfig): string {
  const user = encodeURIComponent(db.DB_USER);
  const auth = db.DB_PASSWORD ? `:${encodeURIComponent(db.DB_PASSWORD)}` : '';
  const ssl = db.DB_SSLMODE === 'disable' ? '' : `&sslmode=${db.DB_SSLMODE}`;
  const query = `schema=public&connection_limit=${db.DB_MAX_OPEN_CONNS}${ssl}`;

  return `postgresql://${user}${auth}@${db.DB_HOST}:${db.DB_PORT}/${db.DB_NAME}?${query}`;
}

function loadEnv() {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    console.error('Invalid environment variables:', z.treeifyError(parsed.error));
    throw new Error('Environment configuration validation failed');
  }

  const databaseUrl = process.env.DATABASE_URL?.trim() || buildDatabaseUrl(parsed.data);
  const directUrl = process.env.DIRECT_URL || databaseUrl;

  process.env.DATABASE_URL = databaseUrl;
  process.env.DIRECT_URL = directUrl;

  return { ...parsed.data, DATABASE_URL: databaseUrl, DIRECT_URL: directUrl };
}

export const env = loadEnv();
export type Env = typeof env;