import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { installPaymentFakes, resetPaymentSettings, settingsRows } from './helpers/fakePaymentSettings.js';

type SettingsModule = typeof import('../services/paymentSettings.service.js');
type HelpersModule = typeof import('../services/paymentSettings.helpers.js');
type BoxModule = typeof import('../utils/secretBox.js');

let service: SettingsModule;
let helpers: HelpersModule;
let box: BoxModule;

const ACTOR = { adminId: 'admin-1', email: 'admin@retailer-system.com' };

before(async () => {
  await installPaymentFakes();
  box = await import('../utils/secretBox.js');
  helpers = await import('../services/paymentSettings.helpers.js');
  service = await import('../services/paymentSettings.service.js');
});

beforeEach(async () => {
  await resetPaymentSettings();
});

describe('Secrets at rest (DS-37)', () => {
  it('round-trips a sealed value', () => {
    const sealed = box.seal('sk_test_51HxExampleKey4242');
    assert.notEqual(sealed, 'sk_test_51HxExampleKey4242');
    assert.equal(box.open(sealed), 'sk_test_51HxExampleKey4242');
  });

  it('refuses a tampered ciphertext rather than returning garbage', () => {
    const sealed = box.seal('sk_test_51HxExampleKey4242');
    const parts = sealed.split('.');
    parts[3] = Buffer.from('not-the-original-bytes').toString('base64url');
    assert.throws(() => box.open(parts.join('.')), box.SecretBoxError);
  });

  it('masks to prefix, dots and the last four', () => {
    assert.equal(box.mask('sk_test_51HxExampleKey4242'), 'sk_test_••••4242');
    assert.equal(box.mask('whsec_abcdefghijkl9999'), 'whsec_••••9999');
    assert.equal(box.mask(''), '');
  });
});

describe('Key prefixes are tied to the mode (DS-37)', () => {
  it('rejects a live secret key saved under test mode', () => {
    assert.throws(() => helpers.assertKeyShape('test', { secretKey: 'sk_live_realmoney' }), /sk_test_/);
  });

  it('rejects a test secret key saved under live mode', () => {
    assert.throws(() => helpers.assertKeyShape('live', { secretKey: 'sk_test_sandbox' }), /sk_live_/);
  });

  it('rejects a publishable key from the wrong mode', () => {
    assert.throws(() => helpers.assertKeyShape('live', { publishableKey: 'pk_test_x' }), /pk_live_/);
  });

  it('requires whsec_ on the webhook secret', () => {
    assert.throws(() => helpers.assertKeyShape('test', { webhookSecret: 'sk_test_oops' }), /whsec_/);
  });

  it('accepts a matching set', () => {
    assert.doesNotThrow(() =>
      helpers.assertKeyShape('test', {
        secretKey: 'sk_test_a', publishableKey: 'pk_test_b', webhookSecret: 'whsec_c',
      })
    );
  });
});

describe('Saved settings are encrypted and masked (DS-37)', () => {
  it('stores the secret encrypted, never in the clear', async () => {
    await service.savePaymentSettings(
      { mode: 'test', secretKey: 'sk_test_51HxExampleKey4242', webhookSecret: 'whsec_abcdefghijkl9999' },
      ACTOR
    );

    const row = settingsRows.get('stripe')!;
    assert.ok(row.secretKeyEncrypted.startsWith('v1.'));
    assert.ok(!JSON.stringify(row).includes('sk_test_51HxExampleKey4242'));
    assert.ok(!JSON.stringify(row).includes('whsec_abcdefghijkl9999'));
  });

  it('returns the secret masked, with isSet, and never in full', async () => {
    await service.savePaymentSettings({ mode: 'test', secretKey: 'sk_test_51HxExampleKey4242' }, ACTOR);

    const masked = await service.getMaskedPaymentSettings();
    assert.equal(masked.secretKey.isSet, true);
    assert.equal(masked.secretKey.masked, 'sk_test_••••4242');
    assert.equal(masked.secretKey.source, 'database');
    assert.ok(!JSON.stringify(masked).includes('sk_test_51HxExampleKey4242'));
  });

  it('keeps the stored secret when the field is submitted empty', async () => {
    await service.savePaymentSettings({ mode: 'test', secretKey: 'sk_test_original4242' }, ACTOR);
    await service.savePaymentSettings({ currency: 'usd', secretKey: '' }, ACTOR);

    const resolved = await service.getPaymentSettings();
    assert.equal(resolved.secretKey, 'sk_test_original4242');
    assert.equal(resolved.currency, 'USD');
  });

  it('refuses to switch payments on without keys, and writes nothing', async () => {
    await assert.rejects(() => service.savePaymentSettings({ enabled: true }, ACTOR), /secret key/i);
    assert.equal(settingsRows.size, 0);
  });

  it('falls back to .env when no row has been saved', async () => {
    const resolved = await service.getPaymentSettings();
    assert.equal(resolved.sources.secretKey, 'unset');
    assert.equal(resolved.enabled, false);
  });

  it('keeps payments closed until they are switched on with a key', async () => {
    const stripeClient = await import('../integrations/stripe/stripe.client.js');
    assert.equal(await stripeClient.paymentsAreLive(), false);

    await service.savePaymentSettings({ mode: 'test', secretKey: 'sk_test_key4242' }, ACTOR);
    assert.equal(await stripeClient.paymentsAreLive(), false, 'a key alone is not consent to charge');

    await service.savePaymentSettings({ enabled: true, publishableKey: 'pk_test_key4242' }, ACTOR);
    assert.equal(await stripeClient.paymentsAreLive(), true);

    await service.savePaymentSettings({ enabled: false }, ACTOR);
    assert.equal(await stripeClient.paymentsAreLive(), false, 'switching off closes checkout again');
  });

  it('prefers the database key over the .env one', async () => {
    await service.savePaymentSettings({ mode: 'test', secretKey: 'sk_test_fromdatabase' }, ACTOR);
    const resolved = await service.getPaymentSettings();
    assert.equal(resolved.secretKey, 'sk_test_fromdatabase');
    assert.equal(resolved.sources.secretKey, 'database');
  });
});
