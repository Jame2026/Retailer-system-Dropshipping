import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { installPaymentFakes, resetPaymentSettings } from './helpers/fakePaymentSettings.js';

let env: typeof import('../config/env.js').env;
let paymentController: typeof import('../controllers/payment.controller.js').paymentController;
let settingsService: typeof import('../services/paymentSettings.service.js');

function fakeRes() {
  let statusCode = 0;
  let body: any = null;
  const res: any = {
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: any) {
      body = payload;
      return res;
    },
  };
  return { res, getResult: () => ({ statusCode, body }) };
}

before(async () => {
  await installPaymentFakes();
  ({ env } = await import('../config/env.js'));
  ({ paymentController } = await import('../controllers/payment.controller.js'));
  settingsService = await import('../services/paymentSettings.service.js');
});

beforeEach(async () => {
  await resetPaymentSettings();
  env.NODE_ENV = 'development';
  env.DEMO_PAYMENTS_ENABLED = false;
});

describe('public payment config endpoint', () => {
  it('reports demoEnabled only outside production when DEMO_PAYMENTS_ENABLED is true', async () => {
    env.DEMO_PAYMENTS_ENABLED = true;
    const devRes = fakeRes();
    await paymentController.publicConfig({} as any, devRes.res, (e) => { throw e; });
    assert.equal(devRes.getResult().statusCode, 200);
    assert.equal(devRes.getResult().body.data.enabled, false);
    assert.equal(devRes.getResult().body.data.demoEnabled, true);

    env.NODE_ENV = 'production';
    const prodRes = fakeRes();
    await paymentController.publicConfig({} as any, prodRes.res, (e) => { throw e; });
    assert.equal(prodRes.getResult().body.data.demoEnabled, false);
  });

  it('activates Stripe config dynamically when keys are saved and enabled', async () => {
    await settingsService.savePaymentSettings(
      {
        mode: 'test',
        enabled: true,
        publishableKey: 'pk_test_dynamic_123456',
        secretKey: 'sk_test_dynamic_123456',
      },
      { adminId: 'admin-1', email: 'admin@retailer-system.com' }
    );

    const { res, getResult } = fakeRes();
    await paymentController.publicConfig({} as any, res, (e) => { throw e; });
    const data = getResult().body.data;
    assert.equal(data.enabled, true);
    assert.equal(data.mode, 'test');
    assert.equal(data.publishableKey, 'pk_test_dynamic_123456');
  });
});
