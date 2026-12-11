import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';
import { installPaymentFakes, resetPaymentSettings } from './helpers/fakePaymentSettings.js';

type WebhookModule = typeof import('../services/payment.webhook.js');
type SettingsModule = typeof import('../services/paymentSettings.service.js');

let verifyStripeEvent: WebhookModule['verifyStripeEvent'];
let service: SettingsModule;

const ACTOR = { adminId: 'admin-1', email: 'admin@retailer-system.com' };
const SIGNING_SECRET = 'whsec_testsigningsecret0001';

const PAYLOAD = JSON.stringify({
  id: 'evt_test_1',
  object: 'event',
  type: 'payment_intent.succeeded',
  data: { object: { id: 'pi_123', amount_received: 6849, currency: 'usd', metadata: { orderId: 'o1' } } },
});

/** Sign a payload exactly as Stripe would, using the library's own test helper. */
function signedHeader(secret: string, payload = PAYLOAD): string {
  return Stripe.webhooks.generateTestHeaderString({ payload, secret });
}

before(async () => {
  await installPaymentFakes();
  service = await import('../services/paymentSettings.service.js');
  const mod = await import('../services/payment.webhook.js');
  verifyStripeEvent = mod.verifyStripeEvent;
});

beforeEach(async () => {
  await resetPaymentSettings();
});

describe('The webhook verifies against the signing secret stored in the database (DS-37)', () => {
  it('refuses every event while no signing secret is configured', async () => {
    await assert.rejects(
      () => verifyStripeEvent(Buffer.from(PAYLOAD), signedHeader(SIGNING_SECRET)),
      /webhook secret is not configured/i
    );
  });

  it('accepts an event signed with the secret saved in the admin panel', async () => {
    await service.savePaymentSettings(
      { mode: 'test', secretKey: 'sk_test_key4242', webhookSecret: SIGNING_SECRET },
      ACTOR
    );

    const event = await verifyStripeEvent(Buffer.from(PAYLOAD), signedHeader(SIGNING_SECRET));
    assert.equal(event.id, 'evt_test_1');
    assert.equal(event.type, 'payment_intent.succeeded');
  });

  it('rejects an event signed with a different secret', async () => {
    await service.savePaymentSettings(
      { mode: 'test', secretKey: 'sk_test_key4242', webhookSecret: SIGNING_SECRET },
      ACTOR
    );

    await assert.rejects(
      () => verifyStripeEvent(Buffer.from(PAYLOAD), signedHeader('whsec_someoneelsessecret')),
      /Invalid Stripe signature/
    );
  });

  it('rejects a request with no signature header at all', async () => {
    await service.savePaymentSettings(
      { mode: 'test', secretKey: 'sk_test_key4242', webhookSecret: SIGNING_SECRET },
      ACTOR
    );

    await assert.rejects(() => verifyStripeEvent(Buffer.from(PAYLOAD), undefined), /Missing Stripe-Signature/);
  });

  it('rejects a body that was altered after signing', async () => {
    await service.savePaymentSettings(
      { mode: 'test', secretKey: 'sk_test_key4242', webhookSecret: SIGNING_SECRET },
      ACTOR
    );

    const header = signedHeader(SIGNING_SECRET);
    const tampered = PAYLOAD.replace('6849', '1');
    await assert.rejects(() => verifyStripeEvent(Buffer.from(tampered), header), /Invalid Stripe signature/);
  });

  it('follows a rotated secret without a restart', async () => {
    await service.savePaymentSettings(
      { mode: 'test', secretKey: 'sk_test_key4242', webhookSecret: SIGNING_SECRET },
      ACTOR
    );
    await service.savePaymentSettings({ webhookSecret: 'whsec_rotatedsecret0002' }, ACTOR);

    await assert.rejects(
      () => verifyStripeEvent(Buffer.from(PAYLOAD), signedHeader(SIGNING_SECRET)),
      /Invalid Stripe signature/
    );
    const event = await verifyStripeEvent(Buffer.from(PAYLOAD), signedHeader('whsec_rotatedsecret0002'));
    assert.equal(event.id, 'evt_test_1');
  });
});
