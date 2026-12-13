import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import supertest from 'supertest';

process.env.DATABASE_URL ||= 'postgresql://test:test@127.0.0.1:5432/test';
process.env.JWT_SECRET ||= 'test-secret-for-public-limits-32ch';
process.env.CJ_API_KEY ||= 'test-cj-key';
process.env.NODE_ENV = 'test';
process.env.RATE_LIMIT_CHECKOUT_MAX = '2';
process.env.RATE_LIMIT_PRICE_CART_MAX = '3';

let limited: ReturnType<typeof supertest>;
let real: ReturnType<typeof supertest>;

before(async () => {
  const { checkoutLimiter, priceCartLimiter } = await import('../middleware/rateLimit.js');
  const small = express();
  small.post('/checkout', checkoutLimiter, (_q, res) => res.json({ ok: true }));
  small.post('/price-cart', priceCartLimiter, (_q, res) => res.json({ ok: true }));
  limited = supertest(small);
  const { app } = await import('../app.js');
  real = supertest(app);
});

describe('public order limits', () => {
  it('blocks the 3rd checkout inside the window', async () => {
    assert.equal((await limited.post('/checkout')).status, 200);
    assert.equal((await limited.post('/checkout')).status, 200);
    const res = await limited.post('/checkout');
    assert.equal(res.status, 429);
    assert.equal(res.body.success, false);
  });

  it('counts cart pricing separately from checkout', async () => {
    for (let i = 0; i < 3; i++) assert.equal((await limited.post('/price-cart')).status, 200);
    assert.equal((await limited.post('/price-cart')).status, 429);
  });
});

describe('security headers', () => {
  it('sends helmet headers and hides Express', async () => {
    const res = await real.get('/health');
    assert.equal(res.status, 200);
    assert.equal(res.headers['x-powered-by'], undefined);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.ok(res.headers['content-security-policy']);
  });
});