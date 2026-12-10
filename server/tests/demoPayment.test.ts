import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakes, orders, webhookEvents, resetStore, seedOrder } from './helpers/fakeOrderStore.js';
import { env } from '../config/env.js';
let simulateOrderPayment: typeof import('../services/demoPayment.service.js').simulateOrderPayment;
before(async () => { await installFakes(); ({ simulateOrderPayment } = await import('../services/demoPayment.service.js')); env.NODE_ENV = 'development'; env.DEMO_PAYMENTS_ENABLED = true; });
beforeEach(() => resetStore());
describe('development demo payments', () => {
 it('marks exact-amount success as paid and records an audit event', async () => {
  const order=seedOrder({status:'PENDING_PAYMENT',financialStatus:'pending',customerEmail:'buyer@example.com',currency:'USD',totalPrice:19.99});
  const result=await simulateOrderPayment(order.id,'BUYER@example.com','success');
  assert.equal(result.outcome,'success'); assert.equal(orders.get(order.id)?.status,'PENDING_HOLD');
  assert.equal(orders.get(order.id)?.financialStatus,'paid'); assert.equal(webhookEvents[0]?.eventType,'demo.payment.success');
 });
 it('keeps failed and cancelled attempts unpaid and retryable', async () => {
  for (const outcome of ['failed','cancelled'] as const) {
   const order=seedOrder({status:'PENDING_PAYMENT',financialStatus:'pending',customerEmail:'buyer@example.com',currency:'USD',totalPrice:12});
   await simulateOrderPayment(order.id,'buyer@example.com',outcome);
   assert.equal(orders.get(order.id)?.status,'PENDING_PAYMENT'); assert.equal(orders.get(order.id)?.financialStatus,outcome);
  }
 });
 it('rejects an incorrect email and an order that is not awaiting payment', async () => {
  const order=seedOrder({status:'PENDING_PAYMENT',customerEmail:'buyer@example.com',currency:'USD',totalPrice:5});
  await assert.rejects(()=>simulateOrderPayment(order.id,'intruder@example.com','success'),/could not be verified/);
  orders.get(order.id)!.status='PENDING_HOLD';
  await assert.rejects(()=>simulateOrderPayment(order.id,'buyer@example.com','success'),/no longer awaiting payment/);
 });
 it('cannot be enabled in production even if the flag is true', async () => {
  env.NODE_ENV='production'; env.DEMO_PAYMENTS_ENABLED=true;
  const order=seedOrder({status:'PENDING_PAYMENT',customerEmail:'buyer@example.com',currency:'USD',totalPrice:5});
  await assert.rejects(()=>simulateOrderPayment(order.id,'buyer@example.com','success'),/Demo payments are disabled/);
  env.NODE_ENV='development';
 });
});
