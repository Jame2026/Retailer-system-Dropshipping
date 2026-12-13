import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import supertest from 'supertest';
import jwt from 'jsonwebtoken';
import { totp } from '../utils/totp.js';
import { users, seed, fakeAdminUser, tokenFor } from './helpers/fakeAdminUsers.js';

process.env.DATABASE_URL ||= 'postgresql://test:test@127.0.0.1:5432/test';
process.env.JWT_SECRET ||= 'test-secret-for-auth-hardening-32ch';
process.env.CJ_API_KEY ||= 'test-cj-key';
process.env.NODE_ENV = 'test';
process.env.RATE_LIMIT_REGISTER_MAX = '2';
process.env.RATE_LIMIT_OTP_MAX = '50';

const SECRET = 'JBSWY3DPEHPK3PXP';
let request: ReturnType<typeof supertest>;
let clearGuard: () => void;

before(async () => {
  const { prisma } = await import('../database/client.js');
  Object.defineProperty(prisma, 'adminUser', { value: fakeAdminUser, configurable: true });
  Object.defineProperty(prisma, 'appSetting', {
    value: {
      findMany: async () => [],
      upsert: async ({ where, create }: { where: { key: string }; create: { value: string } }) => ({
        key: where.key,
        value: create.value,
      }),
    },
    configurable: true,
  });

  const { clearOtpAttemptGuard } = await import('../services/auth/otpAttemptGuard.js');
  clearGuard = clearOtpAttemptGuard;

  const { default: authRoutes } = await import('../routes/api/auth.routes.js');
  const { errorHandler } = await import('../middleware/errorHandler.js');
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes as unknown as express.Router);
  app.use(errorHandler);
  request = supertest(app);
});

beforeEach(() => {
  users.clear();
  clearGuard?.();
});

describe('Auth settings authorization & validation', () => {
  it('blocks anonymous and customer callers on GET /settings, allows staff', async () => {
    const anon = await request.get('/api/auth/settings');
    assert.equal(anon.status, 401);

    const customer = seed({ email: 'cust@example.com', role: 'customer' });
    const custRes = await request.get('/api/auth/settings').set('Authorization', `Bearer ${tokenFor(customer)}`);
    assert.equal(custRes.status, 403);

    const op = seed({ email: 'op@example.com', role: 'operator' });
    const opRes = await request.get('/api/auth/settings').set('Authorization', `Bearer ${tokenFor(op)}`);
    assert.equal(opRes.status, 200);
    assert.equal(opRes.body.success, true);
  });

  it('requires superadmin on PUT /settings and rejects unknown keys via validateBody', async () => {
    const op = seed({ email: 'op@example.com', role: 'operator' });
    const opPut = await request
      .put('/api/auth/settings')
      .set('Authorization', `Bearer ${tokenFor(op)}`)
      .send({ 'auth.requireOtp': false });
    assert.equal(opPut.status, 403);

    const boss = seed({ email: 'boss@example.com', role: 'superadmin' });
    const badKey = await request
      .put('/api/auth/settings')
      .set('Authorization', `Bearer ${tokenFor(boss)}`)
      .send({ unknownKey: 123 });
    assert.equal(badKey.status, 400);

    const okPut = await request
      .put('/api/auth/settings')
      .set('Authorization', `Bearer ${tokenFor(boss)}`)
      .send({ 'auth.requireOtp': true });
    assert.equal(okPut.status, 200);
  });
});

describe('Per-session OTP lockout & single-use tokens', () => {
  it('locks /verify-otp and increments tokenVersion on the 5th bad code', async () => {
    const staff = seed({ email: 'otp@example.com', role: 'operator', totpEnabled: true, totpSecret: SECRET });
    const otpSession = jwt.sign(
      { adminId: staff.id, email: staff.email, purpose: 'otp', tokenVersion: 0 },
      process.env.JWT_SECRET as string,
      { expiresIn: '5m' }
    );

    for (let i = 0; i < 4; i++) {
      const fail = await request.post('/api/auth/verify-otp').send({ otpSession, otp: '000000' });
      assert.equal(fail.status, 401);
      assert.equal(users.get(staff.id)?.tokenVersion, 0);
    }

    const lockRes = await request.post('/api/auth/verify-otp').send({ otpSession, otp: '000000' });
    assert.equal(lockRes.status, 429);
    assert.equal(users.get(staff.id)?.tokenVersion, 1);

    const replayAfterLock = await request.post('/api/auth/verify-otp').send({ otpSession, otp: '000000' });
    assert.equal(replayAfterLock.status, 429);
  });

  it('marks used otpSession single-use so it cannot be replayed after success', async () => {
    const staff = seed({ email: 'once@example.com', role: 'operator', totpEnabled: true, totpSecret: SECRET });
    const otpSession = jwt.sign(
      { adminId: staff.id, email: staff.email, purpose: 'otp', tokenVersion: 0 },
      process.env.JWT_SECRET as string,
      { expiresIn: '5m' }
    );
    const validCode = totp(SECRET);

    const ok = await request.post('/api/auth/verify-otp').send({ otpSession, otp: validCode });
    assert.equal(ok.status, 200);
    assert.ok(ok.body.data.token);

    const replay = await request.post('/api/auth/verify-otp').send({ otpSession, otp: validCode });
    assert.equal(replay.status, 401);
  });

  it('locks /2fa/enable and blocks subsequent /2fa/setup after 5 invalid codes', async () => {
    const staff = seed({ email: 'enroll@example.com', role: 'operator', totpEnabled: false, totpSecret: SECRET });
    const setupToken = jwt.sign(
      { adminId: staff.id, email: staff.email, purpose: '2fa-setup', tokenVersion: 0 },
      process.env.JWT_SECRET as string,
      { expiresIn: '15m' }
    );

    for (let i = 0; i < 4; i++) {
      const fail = await request.post('/api/auth/2fa/enable').send({ setupToken, otp: '111111' });
      assert.equal(fail.status, 401);
    }

    const locked = await request.post('/api/auth/2fa/enable').send({ setupToken, otp: '111111' });
    assert.equal(locked.status, 429);
    assert.equal(users.get(staff.id)?.tokenVersion, 1);

    const rotateAfterLock = await request.post('/api/auth/2fa/setup').send({ setupToken });
    assert.equal(rotateAfterLock.status, 429);
  });
});

describe('Dedicated registerLimiter & GET /users pagination', () => {
  it('throttles /customer-register independently from /login', async () => {
    const first = await request
      .post('/api/auth/customer-register')
      .send({ name: 'A', email: 'a@example.com', password: 'Password1' });
    assert.equal(first.status, 201);
    assert.equal(first.body.data.user.role, 'customer');

    const second = await request
      .post('/api/auth/customer-register')
      .send({ name: 'B', email: 'b@example.com', password: 'Password1' });
    assert.equal(second.status, 201);

    const third = await request
      .post('/api/auth/customer-register')
      .send({ name: 'C', email: 'c@example.com', password: 'Password1' });
    assert.equal(third.status, 429);

    const loginStillWorks = await request
      .post('/api/auth/login')
      .send({ email: 'a@example.com', password: 'WrongPassword!' });
    assert.equal(loginStillWorks.status, 401);
  });

  it('paginates GET /users without exposing sensitive columns', async () => {
    const boss = seed({ email: 'boss@example.com', role: 'superadmin', passwordHash: 'secret-hash', totpSecret: SECRET });
    seed({ email: 's1@example.com', role: 'operator' });
    seed({ email: 's2@example.com', role: 'support' });

    const page2 = await request
      .get('/api/auth/users?page=2&limit=2')
      .set('Authorization', `Bearer ${tokenFor(boss)}`);
    assert.equal(page2.status, 200);
    assert.equal(page2.body.users.length, 1);
    assert.deepEqual(page2.body.pagination, { page: 2, limit: 2, total: 3, totalPages: 2 });
    assert.equal(page2.body.users[0].passwordHash, undefined);
    assert.equal(page2.body.users[0].totpSecret, undefined);

    const badQuery = await request
      .get('/api/auth/users?limit=500')
      .set('Authorization', `Bearer ${tokenFor(boss)}`);
    assert.equal(badQuery.status, 400);
  });
});
