import { Request, Response, NextFunction, RequestHandler } from 'express';
import { env } from '../config/env.js';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { settingsService, AppSettings } from '../services/settings.service.js';
import { logger } from '../utils/logger.js';

interface LimitConfig {
  windowSec: number;
  max: number;
}

interface LimiterCacheEntry {
  windowSec: number;
  max: number;
  limiter: RequestHandler;
}

const limiterCache = new Map<string, LimiterCacheEntry>();

function buildLimiter(name: string, config: LimitConfig, opts: { skipSuccessful: boolean; keySuffix?: (req: Request) => string }): RequestHandler {
  return rateLimit({
    windowMs: config.windowSec * 1000,
    limit: config.max,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: opts.skipSuccessful,
    keyGenerator: (req: Request) => {
      const ip = ipKeyGenerator(req.ip || req.socket?.remoteAddress || 'unknown');
      const suffix = opts.keySuffix?.(req) ?? '';
      return `${ip}${suffix}`;
    },
    handler: (_req: Request, res: Response) => {
      const minutes = Math.ceil(config.windowSec / 60);
      res.status(429).json({
        success: false,
        error: `Too many requests. Please try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.`,
      });
    },
  });
}

export function dynamicLimiter(
  name: string,
  pick: (settings: AppSettings) => LimitConfig,
  opts: { skipSuccessful?: boolean; keySuffix?: (req: Request) => string } = {}
): RequestHandler {
  const skipSuccessful = opts.skipSuccessful ?? false;

  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const settings = await settingsService.getAll();
      const config = pick(settings);

      let entry = limiterCache.get(name);

      if (entry?.windowSec !== config.windowSec || entry?.max !== config.max) {
        entry = {
          windowSec: config.windowSec,
          max: config.max,
          limiter: buildLimiter(name, config, { skipSuccessful, keySuffix: opts.keySuffix }),
        };
        limiterCache.set(name, entry);
      }

      return entry.limiter(req, res, next);
    } catch (error) {
      logger.warn({ limiter: name, error }, 'Rate limiter check failed; allowing request');
      return next();
    }
  };
}

export const apiLimiter = dynamicLimiter('api', (s) => ({
  windowSec: s['rateLimit.api.windowSec'],
  max: s['rateLimit.api.max'],
}));

export const loginLimiter = dynamicLimiter(
  'login',
  (s) => ({ windowSec: s['rateLimit.login.windowSec'], max: s['rateLimit.login.max'] }),
  {
    skipSuccessful: true,
    keySuffix: (req) => {
      const email = typeof req.body?.email === 'string' ? req.body.email.toLowerCase() : '';
      return `|${email}`;
    },
  }
);

export const otpLimiter = dynamicLimiter(
  'otp',
  (s) => ({ windowSec: s['rateLimit.otp.windowSec'], max: s['rateLimit.otp.max'] }),
  { skipSuccessful: true }
);

export const passwordLimiter = dynamicLimiter(
  'password',
  (s) => ({ windowSec: s['rateLimit.login.windowSec'], max: s['rateLimit.login.max'] }),
  {
    skipSuccessful: true,
    keySuffix: (req) => {
      const bodyEmail = typeof req.body?.email === 'string' ? req.body.email : '';
      const rawUserEmail = (req as { user?: { email?: unknown } }).user?.email;
      const userEmail = typeof rawUserEmail === 'string' ? rawUserEmail : '';
      return `|${(bodyEmail || userEmail).toLowerCase()}`;
    },
  }
);

// ── Public order routes (fixed limits from env, no database lookup) ──
export function staticLimiter(name: string, config: LimitConfig): RequestHandler {
  return buildLimiter(name, config, { skipSuccessful: false });
}

export const checkoutLimiter = staticLimiter('checkout', {
  windowSec: env.RATE_LIMIT_CHECKOUT_WINDOW_SEC,
  max: env.RATE_LIMIT_CHECKOUT_MAX,
});

export const priceCartLimiter = staticLimiter('price-cart', {
  windowSec: env.RATE_LIMIT_CHECKOUT_WINDOW_SEC,
  max: env.RATE_LIMIT_PRICE_CART_MAX,
});

export const registerLimiter = staticLimiter('register', {
  windowSec: env.RATE_LIMIT_REGISTER_WINDOW_SEC,
  max: env.RATE_LIMIT_REGISTER_MAX,
});