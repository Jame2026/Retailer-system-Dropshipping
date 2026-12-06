import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * CJ signs each webhook push with HMAC-SHA256 over the raw JSON body, keyed with
 * your CJ openId, Base64-encoded, sent in the `sign` header.
 * https://developers.cjdropshipping.com/en/api/start/webhook.html
 */
export function computeCjSignature(rawBody: Buffer | string, openId: string): string {
  return createHmac('sha256', openId).update(rawBody).digest('base64');
}

export function verifyCjSignature(rawBody: Buffer | string, sign: string | undefined, openId: string): boolean {
  if (!sign || !openId) return false;
  const expected = Buffer.from(computeCjSignature(rawBody, openId));
  const given = Buffer.from(sign.trim());
  return expected.length === given.length && timingSafeEqual(expected, given);
}
