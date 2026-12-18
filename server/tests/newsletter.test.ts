import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, maskEmail, subscribersCsv } from '../utils/newsletterView.js';
import { listSubscribersSchema, subscribeSchema, subscriberIdParamSchema } from '../validators/newsletter.validator.js';

describe('newsletter sign-up validation', () => {
  test('stores the email trimmed and lower-case', () => {
    assert.equal(subscribeSchema.parse({ email: '  Jane.Doe@Example.COM ' }).email, 'jane.doe@example.com');
  });
  test('refuses a missing, empty or malformed email with a readable message', () => {
    for (const body of [{}, { email: '' }, { email: '   ' }, { email: 'not-an-email' }, { email: 42 }]) {
      const result = subscribeSchema.safeParse(body);
      assert.equal(result.success, false, JSON.stringify(body));
      assert.match(result.error!.issues[0].message, /email/i);
    }
  });
  test('refuses an address longer than email allows', () => {
    assert.equal(subscribeSchema.safeParse({ email: `${'a'.repeat(250)}@x.io` }).success, false);
  });
  test('passes the bot trap through so the controller can drop it quietly', () => {
    assert.equal(subscribeSchema.parse({ email: 'a@b.co', website: 'spam.example' }).website, 'spam.example');
  });
  test('admin list paging has safe defaults and limits', () => {
    assert.deepEqual(listSubscribersSchema.parse({}), { page: 1, limit: 25 });
    assert.equal(listSubscribersSchema.safeParse({ limit: '500' }).success, false);
    assert.equal(subscriberIdParamSchema.safeParse({ id: 'abc' }).success, false);
  });
});

describe('masking emails for the audit log', () => {
  test('keeps two letters and the domain', () => {
    assert.equal(maskEmail('jane.doe@example.com'), 'ja***@example.com');
  });
  test('handles one-letter names and broken values', () => {
    assert.equal(maskEmail('j@example.com'), 'j***@example.com');
    assert.equal(maskEmail('nope'), '***');
  });
});

describe('subscriber CSV export', () => {
  test('quotes commas and quotes', () => {
    assert.equal(csvCell('a,b'), '"a,b"');
    assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  });
  test('stops spreadsheets running a value as a formula', () => {
    assert.equal(csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
    assert.equal(csvCell('+1@x.io'), "'+1@x.io");
    assert.equal(csvCell('@sum'), "'@sum");
  });
  test('writes a header and one line per subscriber', () => {
    const at = new Date('2026-12-18T10:00:00.000Z');
    const csv = subscribersCsv([{ email: 'a@b.co', source: 'footer', createdAt: at, consentedAt: at }]);
    assert.equal(csv, 'email,source,subscribed_at,consented_at\r\na@b.co,footer,2026-12-18T10:00:00.000Z,2026-12-18T10:00:00.000Z\r\n');
  });
});
