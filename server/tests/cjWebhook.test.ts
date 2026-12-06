import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import express from 'express';
import supertest from 'supertest';
import { installFakes, orders, resetStore, seedOrder } from './helpers/fakeOrderStore.js';

const OPEN_ID = '1234567890123456789';
let request: ReturnType<typeof supertest>;
let env: { CJ_WEBHOOK_OPEN_ID: string };
let sigUtil: typeof import('../utils/cjWebhookSignature.js');

// Independent of the code under test: CJ's documented recipe.
const sign = (raw: string, key = OPEN_ID) => createHmac('sha256', key).update(raw).digest('base64');

function post(body: unknown, opts: { sig?: string | null; raw?: string } = {}) {
  const raw = opts.raw ?? JSON.stringify(body);
  const req = request.post('/webhooks/cj').set('Content-Type', 'application/json');
  const s = opts.sig === undefined ? sign(raw) : opts.sig;
  if (s !== null) req.set('sign', s);
  return req.send(raw);
}

before(async () => {
  await installFakes();
  env = (await import('../config/env.js')).env as any;
  sigUtil = await import('../utils/cjWebhookSignature.js');
  const { captureRawBody } = await import('../middleware/verifyCjWebhook.js');
  const { default: routes } = await import('../routes/index.js');
  const { errorHandler } = await import('../middleware/errorHandler.js');
  const app = express();
  app.use(express.json({ limit: '1mb', verify: captureRawBody }));
  app.use('/', routes as unknown as express.Router);
  app.use(errorHandler);
  request = supertest(app);
});

beforeEach(() => {
  resetStore();
  env.CJ_WEBHOOK_OPEN_ID = OPEN_ID;
});

describe('CJ signature helper', () => {
  it('matches the documented HMAC-SHA256 / Base64 recipe', () => {
    const raw = '{"type":"ORDER","params":{"orderNumber":"#1"}}';
    assert.equal(sigUtil.computeCjSignature(raw, OPEN_ID), sign(raw));
    assert.equal(sigUtil.verifyCjSignature(raw, sign(raw), OPEN_ID), true);
    assert.equal(sigUtil.verifyCjSignature(raw, sign(raw, 'other'), OPEN_ID), false);
    assert.equal(sigUtil.verifyCjSignature(raw, undefined, OPEN_ID), false);
    assert.equal(sigUtil.verifyCjSignature(raw, 'short', OPEN_ID), false);
  });
});

describe('POST /webhooks/cj', () => {
  const shipped = (orderNumber: string) => ({
    type: 'ORDER',
    messageId: 'm1',
    params: { orderNumber, cjOrderId: 'CJ1', orderStatus: 'SHIPPED', trackNumber: 'TRK1' },
  });

  it('rejects an unsigned event and changes nothing', async () => {
    const o = seedOrder({ status: 'DISPATCHED_TO_SUPPLIER' });
    const res = await post(shipped(o.orderNumber), { sig: null });
    assert.equal(res.status, 401);
    assert.equal(orders.get(o.id)!.status, 'DISPATCHED_TO_SUPPLIER');
  });

  it('rejects a wrongly signed event', async () => {
    const o = seedOrder({ status: 'DISPATCHED_TO_SUPPLIER' });
    const res = await post(shipped(o.orderNumber), { sig: sign('{}') });
    assert.equal(res.status, 401);
    assert.equal(orders.get(o.id)!.status, 'DISPATCHED_TO_SUPPLIER');
  });

  it('verifies the raw bytes, so a re-formatted body with the original signature fails', async () => {
    const o = seedOrder({ status: 'DISPATCHED_TO_SUPPLIER' });
    const body = shipped(o.orderNumber);
    const res = await post(body, { raw: JSON.stringify(body, null, 2), sig: sign(JSON.stringify(body)) });
    assert.equal(res.status, 401);
  });

  it('refuses events when no openId is configured (fails closed)', async () => {
    env.CJ_WEBHOOK_OPEN_ID = '';
    const o = seedOrder({ status: 'DISPATCHED_TO_SUPPLIER' });
    const res = await post(shipped(o.orderNumber));
    assert.equal(res.status, 503);
    assert.equal(orders.get(o.id)!.status, 'DISPATCHED_TO_SUPPLIER');
  });

  it('still answers CJ registration checks with 200', async () => {
    const res = await post({ messageId: 'wallet-registration-check', openId: OPEN_ID }, { sig: null });
    assert.equal(res.status, 200);
    assert.equal(res.body.result, true);
  });

  it('applies a correctly signed event', async () => {
    const o = seedOrder({ status: 'DISPATCHED_TO_SUPPLIER' });
    const res = await post(shipped(o.orderNumber));
    assert.equal(res.status, 200);
    assert.equal(orders.get(o.id)!.status, 'SHIPPED');
  });

  it('a late SHIPPED event cannot reopen a cancelled order', async () => {
    const o = seedOrder({ status: 'CANCELLED' });
    const res = await post(shipped(o.orderNumber));
    assert.equal(res.status, 200);
    assert.equal(orders.get(o.id)!.status, 'CANCELLED');
  });

  it('an out-of-order PROCESSING event does not move a delivered order backwards', async () => {
    const o = seedOrder({ status: 'DELIVERED' });
    const body = { type: 'ORDER', params: { orderNumber: o.orderNumber, orderStatus: 'PROCESSING' } };
    await post(body);
    assert.equal(orders.get(o.id)!.status, 'DELIVERED');
  });

  it('a LOGISTIC event does not touch an order mid-dispatch', async () => {
    const o = seedOrder({ status: 'PROCESSING', dispatchLockedAt: new Date() });
    const body = { type: 'LOGISTIC', params: { orderId: o.orderNumber, trackingNumber: 'TRK9' } };
    await post(body);
    assert.equal(orders.get(o.id)!.status, 'PROCESSING');
  });
});
