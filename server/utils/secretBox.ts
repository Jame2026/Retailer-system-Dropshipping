import { createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';

/**
 * AES-256-GCM for the secrets the admin panel stores in the database (DS-37).
 *
 * A sealed value is `v1.<iv>.<tag>.<ciphertext>`, each part base64url. GCM's tag
 * makes tampering a decryption failure rather than silent garbage, and the
 * version prefix leaves room to rotate the scheme later without guessing at the
 * format of rows already written.
 *
 * The key is PAYMENT_SETTINGS_ENCRYPTION_KEY: 32 bytes, base64. Without it the
 * store still runs on the .env fallback — only database-backed secrets are
 * refused, and with an error that says which variable is missing.
 */

const VERSION = 'v1';
const IV_BYTES = 12;
const KEY_BYTES = 32;

export class SecretBoxError extends Error {}

let cachedKey: Buffer | null = null;

/** The configured key, or null when the variable is unset. Throws if it is set but malformed. */
export function encryptionKey(): Buffer | null {
  if (cachedKey) return cachedKey;
  const raw = env.PAYMENT_SETTINGS_ENCRYPTION_KEY.trim();
  if (!raw) return null;

  let key: Buffer;
  try {
    key = Buffer.from(raw, 'base64');
  } catch {
    throw new SecretBoxError('PAYMENT_SETTINGS_ENCRYPTION_KEY is not valid base64.');
  }
  if (key.length !== KEY_BYTES) {
    throw new SecretBoxError(
      `PAYMENT_SETTINGS_ENCRYPTION_KEY must decode to ${KEY_BYTES} bytes, got ${key.length}.`
    );
  }
  cachedKey = key;
  return cachedKey;
}

export function isEncryptionConfigured(): boolean {
  return encryptionKey() !== null;
}

function requireKey(): Buffer {
  const key = encryptionKey();
  if (!key) {
    throw new SecretBoxError(
      'PAYMENT_SETTINGS_ENCRYPTION_KEY is not set, so payment secrets cannot be stored. ' +
        'Generate one with: npm run payments:key --prefix server'
    );
  }
  return key;
}

/** Encrypt a secret for storage. Empty input is rejected: callers mean "keep" by passing null. */
export function seal(plaintext: string): string {
  if (!plaintext) throw new SecretBoxError('Refusing to seal an empty value.');
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', requireKey(), iv);
  const body = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString('base64url'), tag.toString('base64url'), body.toString('base64url')].join('.');
}

/** Decrypt a sealed value. Any tampering or a wrong key raises SecretBoxError. */
export function open(sealed: string): string {
  const parts = sealed.split('.');
  if (parts.length !== 4 || parts[0] !== VERSION) {
    throw new SecretBoxError('Stored secret is not in the expected format.');
  }
  const [, ivPart, tagPart, bodyPart] = parts;
  try {
    const decipher = createDecipheriv('aes-256-gcm', requireKey(), Buffer.from(ivPart, 'base64url'));
    decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(bodyPart, 'base64url')), decipher.final()]).toString('utf8');
  } catch (err) {
    if (err instanceof SecretBoxError) throw err;
    throw new SecretBoxError('Stored secret could not be decrypted — wrong key, or the row was altered.');
  }
}

/** `open` that returns null instead of throwing, for read paths that must not 500. */
export function tryOpen(sealed: string | null | undefined): string | null {
  if (!sealed) return null;
  try {
    return open(sealed);
  } catch {
    return null;
  }
}

/**
 * What the browser is allowed to see: the Stripe prefix, dots, last four.
 * `sk_test_51Hx...4242` becomes `sk_test_••••4242`. Short or absent values
 * never reveal a partial secret.
 */
export function mask(secret: string | null | undefined): string {
  const value = (secret ?? '').trim();
  if (!value) return '';
  const match = value.match(/^((?:sk|pk|rk|whsec)_(?:test_|live_)?)/);
  const prefix = match ? match[1] : '';
  const tail = value.length >= 8 ? value.slice(-4) : '';
  return tail ? `${prefix}••••${tail}` : `${prefix}••••`;
}

/** Constant-time compare, for checking a submitted value against a stored one. */
export function sameSecret(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
