import { createHash } from 'node:crypto';
import { prisma } from '../../database/client.js';
import { logger } from '../../utils/logger.js';
import { MemoryCache } from '../../utils/memoryCache.js';
import { invalidateProfileCache } from './admin.service.js';
import { TokenPurpose } from './token.service.js';

export const MAX_OTP_ATTEMPTS = 5;
const MAX_USER_OTP_ATTEMPTS = 10;
const USER_LOCK_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_TOKEN_TTL_MS = 35 * 60 * 1000;

const guardCache = new MemoryCache();

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function tokenTtlMs(expSeconds?: number): number {
  if (!expSeconds) return DEFAULT_TOKEN_TTL_MS;
  return Math.max(expSeconds * 1000 - Date.now(), 60_000);
}

export interface OtpRejection {
  status: 401 | 429;
  error: string;
}

export function checkOtpSessionAccess(purpose: TokenPurpose, token: string, userId?: string): OtpRejection | null {
  const tokenHash = hashToken(token);
  if (guardCache.has(`used:${purpose}:${tokenHash}`)) {
    return { status: 401, error: 'Verification session has already been used. Please sign in again.' };
  }
  if (guardCache.has(`locked:${purpose}:${tokenHash}`) || (userId && guardCache.has(`userLocked:${userId}`))) {
    return {
      status: 429,
      error: 'Too many invalid OTP attempts. Your sign-in session has been invalidated. Please sign in again.',
    };
  }
  return null;
}

export function consumeOtpSession(purpose: TokenPurpose, token: string, userId: string, expSeconds?: number): void {
  const tokenHash = hashToken(token);
  guardCache.set(`used:${purpose}:${tokenHash}`, true, tokenTtlMs(expSeconds));
  guardCache.delete(`fail:${purpose}:${tokenHash}`);
  guardCache.delete(`userFail:${userId}`);
  guardCache.delete(`userLocked:${userId}`);
}

export async function recordOtpFailure(
  purpose: TokenPurpose,
  token: string,
  userId: string,
  expSeconds?: number
): Promise<OtpRejection> {
  const tokenHash = hashToken(token);
  const ttlMs = tokenTtlMs(expSeconds);

  const tokenFailKey = `fail:${purpose}:${tokenHash}`;
  const nextTokenCount = (guardCache.get<number>(tokenFailKey) ?? 0) + 1;
  guardCache.set(tokenFailKey, nextTokenCount, ttlMs);

  const userFailKey = `userFail:${userId}`;
  const nextUserCount = (guardCache.get<number>(userFailKey) ?? 0) + 1;
  guardCache.set(userFailKey, nextUserCount, USER_LOCK_WINDOW_MS);

  const sessionExceeded = nextTokenCount >= MAX_OTP_ATTEMPTS;
  const userExceeded = nextUserCount >= MAX_USER_OTP_ATTEMPTS;

  if (!sessionExceeded && !userExceeded) {
    return {
      status: 401,
      error: 'Invalid OTP code. Check your authenticator app and try again.',
    };
  }

  guardCache.set(`locked:${purpose}:${tokenHash}`, true, ttlMs);
  guardCache.delete(tokenFailKey);
  if (userExceeded) {
    guardCache.set(`userLocked:${userId}`, true, USER_LOCK_WINDOW_MS);
  }

  try {
    await prisma.adminUser.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } },
    });
    invalidateProfileCache(userId);
  } catch (error) {
    logger.warn({ userId, error }, 'Failed to revoke session after OTP lockout');
  }

  logger.warn({ userId, purpose }, 'OTP session locked after repeated invalid attempts');
  return {
    status: 429,
    error: 'Too many invalid OTP attempts. Your sign-in session has been invalidated. Please sign in again.',
  };
}

export function clearOtpAttemptGuard(): void {
  guardCache.clear();
}
