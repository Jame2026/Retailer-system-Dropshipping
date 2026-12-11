import { describe, it, before, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import express from 'express';
import supertest from 'supertest';
import { installFakes, orders, resetStore, seedOrder } from './helpers/fakeOrderStore.js';
import { installWebhookEventFake, resetWebhookEvents, webhookEvents } from './helpers/fakeWebhookEvents.js';

const OPEN_ID = '1234567890123456789';
let request: ReturnType<typeof supertest>;
let env: { CJ_WEBHOOK_OPEN_ID: string };
let service: typeof import('../services/webhook.service.js')['webhookService'];
let originalOrderHandler: (params: Record<string, any>) => Promise<void>;
let orderCalls = 0;
let failNext = false;

const sign = (raw: string) => createHmac('sha256', OPEN_ID).update(raw).digest('base64');

function post(body: unknown, sig?: string | null) {
  const raw = JSON.stringify(body);
  const req = request.post('/webhooks/cj').set('Content-Type', 'application/json');
  const s = sig === undefined ? sign(raw) : sig;
  if (s !== null) req.set('sign', s);
  return req.send(raw);
}

const shipped = (orderNumber: string, messageId?: string, type = 'ORDER') => ({
  type,
  messageType: 'UPDATE',
  ...(messageId ? { messageId } : {}),
  params: { orderNumber, cjOrderId: 'CJ1', orderStatus: 'SHIPPED', trackNumber: 'TRK1' },
});

before(async () => {
  await installFakes();
  await installWebhookEventFake();
  env = (await import('../config/env.js')).env as any;
  ({ webhookService: service } = await import('../services/webhook.service.js'));
  originalOrderHandler = service.handleOrderEvent.bind(service);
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
  resetWebhookEvents();
  env.CJ_WEBHOOK_OPEN_ID = OPEN_ID;
  orderCalls = 0;
  failNext = false;
  service.handleOrderEvent = async (params) => {
    orderCalls++;
    if (failNext) {
      failNext = false;
      throw new Error('boom');
    }
    return originalOrderHandler(params);
  };
});

afterEach(() => {
  service.handleOrderEvent = originalOrderHandler;
});
describe('Repeated CJ webhooks (DS-40)', () => {
  it('handles a message once and ignores the repeat', async () => {
    const o = seedOrder({ status: 'DISPATCHED_TO_SUPPLIER' });
    const first = await post(shipped(o.orderNumber, 'msg-1'));
    const again = await post(shipped(o.orderNumber, 'msg-1'));
    assert.equal(first.status, 200);
    assert.equal(again.status, 200);
    assert.equal(again.body.message, 'duplicate ignored');
    assert.equal(orderCalls, 1);
    assert.equal(webhookEvents.size, 1);
    assert.equal(orders.get(o.id)!.status, 'SHIPPED');
  });

  it('handles different messages for the same order', async () => {
    const o = seedOrder({ status: 'DISPATCHED_TO_SUPPLIER' });
    await post(shipped(o.orderNumber, 'msg-1'));
    await post(shipped(o.orderNumber, 'msg-2'));
    assert.equal(orderCalls, 2);
    assert.equal(webhookEvents.size, 2);
  });

  it('does not mix up the same messageId on two topics', async () => {
    const o = seedOrder({ status: 'DISPATCHED_TO_SUPPLIER' });
    await post(shipped(o.orderNumber, 'same', 'ORDER'));
    const logistic = {
      type: 'LOGISTIC',
      messageType: 'UPDATE',
      messageId: 'same',
      params: { orderId: o.orderNumber, trackingNumber: 'TRK2' },
    };
    const res = await post(logistic);
    assert.equal(res.body.message, 'ok');
    assert.equal(webhookEvents.size, 2);
  });
  it('still handles a push with no messageId and stores nothing', async () => {
    const o = seedOrder({ status: 'DISPATCHED_TO_SUPPLIER' });
    await post(shipped(o.orderNumber));
    await post(shipped(o.orderNumber));
    assert.equal(orderCalls, 2);
    assert.equal(webhookEvents.size, 0);
  });

  it('never stores the registration check', async () => {
    const res = await post({ messageId: 'wallet-registration-check', openId: OPEN_ID }, null);
    assert.equal(res.status, 200);
    assert.equal(webhookEvents.size, 0);
  });

  it('does not store an event with a bad signature, so the real one still works', async () => {
    const o = seedOrder({ status: 'DISPATCHED_TO_SUPPLIER' });
    const forged = await post(shipped(o.orderNumber, 'msg-9'), 'not-a-real-signature');
    assert.equal(forged.status, 401);
    assert.equal(webhookEvents.size, 0);
    const real = await post(shipped(o.orderNumber, 'msg-9'));
    assert.equal(real.status, 200);
    assert.equal(orderCalls, 1);
    assert.equal(webhookEvents.size, 1);
  });

  it('lets a redelivery through when handling failed', async () => {
    const o = seedOrder({ status: 'DISPATCHED_TO_SUPPLIER' });
    failNext = true;
    const failed = await post(shipped(o.orderNumber, 'msg-5'));
    assert.equal(failed.status, 500);
    assert.equal(webhookEvents.size, 0, 'the claim is released so a retry is not skipped');
    const retry = await post(shipped(o.orderNumber, 'msg-5'));
    assert.equal(retry.status, 200);
    assert.equal(orderCalls, 2);
    assert.equal(orders.get(o.id)!.status, 'SHIPPED');
  });
});