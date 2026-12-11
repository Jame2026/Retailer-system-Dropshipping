import { describe, it, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import supertest from 'supertest';
import jwt from 'jsonwebtoken';

// Env must be set before the app modules load (config/env.ts parses at import).
process.env.DATABASE_URL ||= 'postgresql://test:test@127.0.0.1:5432/test';
process.env.JWT_SECRET ||= 'test-secret-for-auth-lockdown';
process.env.CJ_API_KEY ||= 'test-cj-key';
process.env.GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com';
process.env.NODE_ENV = 'test';

type Row = {
  id: string;
  email: string;
  name: string;
  role: string;
  passwordHash: string;
  isActive: boolean;
  tokenVersion: number;
  avatarUrl: string | null;
  totpEnabled: boolean;
  totpSecret: string | null;
  lastLoginAt: Date | null;
};

const users = new Map<string, Row>();
let nextId = 1;

function seed(partial: Partial<Row> & { email: string; role: string }): Row {
  const row: Row = {
    id: `u${nextId++}`,
    name: partial.email.split('@')[0],
    passwordHash: 'x',
    isActive: true,
    tokenVersion: 0,
    avatarUrl: null,
    totpEnabled: false,
    totpSecret: null,
    lastLoginAt: null,
    ...partial,
  };
  users.set(row.id, row);
  return row;
}

const fakeAdminUser = {
  async findUnique({ where }: { where: { id?: string; email?: string } }) {
    for (const u of users.values()) {
      if ((where.id && u.id === where.id) || (where.email && u.email === where.email)) return { ...u };
    }
    return null;
  },
  async create({ data }: { data: Partial<Row> & { email: string } }) {
    return { ...seed({ role: 'operator', ...data }) };
  },
  async update({ where, data }: { where: { id: string }; data: Partial<Row> }) {
    const row = users.get(where.id);
    if (!row) throw new Error('not found');
    for (const [key, value] of Object.entries(data)) {
      if (value && typeof value === 'object' && 'increment' in value) {
        (row as any)[key] = ((row as any)[key] ?? 0) + Number((value as any).increment);
      } else {
        (row as any)[key] = value;
      }
    }
    return { ...row };
  },
  async findMany() {
    return [...users.values()];
  },
};

let googlePayload: Record<string, unknown> = {};
const realFetch = globalThis.fetch;
let request: ReturnType<typeof supertest>;
let requireOtp = true;

function tokenFor(row: Row): string {
  return jwt.sign(
    { adminId: row.id, email: row.email, role: row.role, tokenVersion: row.tokenVersion, purpose: 'access' },
    process.env.JWT_SECRET as string
  );
}

before(async () => {
  const { prisma } = await import('../database/client.js');
  Object.defineProperty(prisma, 'adminUser', { value: fakeAdminUser, configurable: true });

  const { settingsService } = await import('../services/settings.service.js');
  const realGetAll = settingsService.getAll.bind(settingsService);
  settingsService.getAll = async () => ({ ...(await realGetAll().catch(() => ({}) as never)), 'auth.requireOtp': requireOtp } as never);
  Object.defineProperty(prisma, 'appSetting', {
    value: { findMany: async () => [] },
    configurable: true,
  });

  globalThis.fetch = (async () =>
    new Response(JSON.stringify(googlePayload), { status: 200 })) as typeof fetch;

  const { default: authRoutes } = await import('../routes/api/auth.routes.js');
  const { errorHandler } = await import('../middleware/errorHandler.js');
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes as unknown as express.Router);
  app.use(errorHandler);
  request = supertest(app);
});

after(() => {
  globalThis.fetch = realFetch;
});

beforeEach(() => {
  users.clear();
  requireOtp = true;
  googlePayload = {
    aud: 'test-client.apps.googleusercontent.com',
    iss: 'accounts.google.com',
    email: 'newcomer@example.com',
    email_verified: true,
    exp: Math.floor(Date.now() / 1000) + 3600,
    name: 'New Comer',
  };
});

const newStaff = { email: 'staff@example.com', password: 'Passw0rd!', name: 'Staff', role: 'operator' };

describe('POST /api/auth/register (staff accounts)', () => {
  it('rejects anonymous callers', async () => {
    const res = await request.post('/api/auth/register').send({ ...newStaff, role: 'superadmin' });
    assert.equal(res.status, 401);
    assert.equal(users.size, 0);
  });

  it('rejects signed-in operators', async () => {
    const operator = seed({ email: 'op@example.com', role: 'operator' });
    const res = await request
      .post('/api/auth/register')
      .set('Authorization', `Bearer ${tokenFor(operator)}`)
      .send({ ...newStaff, role: 'superadmin' });
    assert.equal(res.status, 403);
    assert.equal(users.size, 1);
  });

  it('rejects signed-in customers', async () => {
    const customer = seed({ email: 'c@example.com', role: 'customer' });
    const res = await request
      .post('/api/auth/register')
      .set('Authorization', `Bearer ${tokenFor(customer)}`)
      .send(newStaff);
    assert.equal(res.status, 403);
  });

  it('lets a superadmin create a staff account with the chosen role', async () => {
    const boss = seed({ email: 'boss@example.com', role: 'superadmin' });
    const res = await request
      .post('/api/auth/register')
      .set('Authorization', `Bearer ${tokenFor(boss)}`)
      .send({ ...newStaff, role: 'support' });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, 'support');
    assert.equal(res.body.token, undefined, 'must not hand the creator a session for the new account');
  });

  it('rejects roles outside the staff set', async () => {
    const boss = seed({ email: 'boss@example.com', role: 'superadmin' });
    const res = await request
      .post('/api/auth/register')
      .set('Authorization', `Bearer ${tokenFor(boss)}`)
      .send({ ...newStaff, role: 'god' });
    assert.equal(res.status, 400);
    assert.equal(users.size, 1);
  });

  it('does not trust a stale token role for a demoted superadmin', async () => {
    const boss = seed({ email: 'boss@example.com', role: 'superadmin' });
    const token = tokenFor(boss);
    users.get(boss.id)!.role = 'operator';
    const res = await request.post('/api/auth/register').set('Authorization', `Bearer ${token}`).send(newStaff);
    assert.equal(res.status, 403);
  });
});

describe('POST /api/auth/logout', () => {
  it('revokes the current token persistently and rejects it on the next request', async () => {
    const staff = seed({ email: 'logout@example.com', role: 'operator' });
    const token = tokenFor(staff);
    const logout = await request.post('/api/auth/logout').set('Authorization', `Bearer ${token}`).send({});
    assert.equal(logout.status, 200);
    assert.equal(users.get(staff.id)?.tokenVersion, 1);
    const stale = await request.get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    assert.equal(stale.status, 401);
    const staleSetup = jwt.sign({ adminId: staff.id, email: staff.email, purpose: '2fa-setup', tokenVersion: 0 }, process.env.JWT_SECRET as string, { expiresIn: '15m' });
    const setup = await request.post('/api/auth/2fa/setup').send({ setupToken: staleSetup });
    assert.equal(setup.status, 401, 'logout also invalidates pending 2FA setup challenges');
  });
});
describe('POST /api/auth/google', () => {
  it('provisions brand-new Google users as customers, never staff', async () => {
    const res = await request.post('/api/auth/google').send({ credential: 'fake' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.user.role, 'customer');
    const created = [...users.values()].find((u) => u.email === 'newcomer@example.com');
    assert.equal(created?.role, 'customer');
  });

  it('requires the OTP step for staff with 2FA enabled', async () => {
    seed({ email: 'newcomer@example.com', role: 'superadmin', totpEnabled: true, totpSecret: 'JBSWY3DPEHPK3PXP' });
    const res = await request.post('/api/auth/google').send({ credential: 'fake' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'otp_required');
    assert.equal(res.body.data.token, undefined);
    assert.ok(res.body.data.otpSession);
  });

  it('requires 2FA setup for staff without 2FA when OTP is mandatory', async () => {
    seed({ email: 'newcomer@example.com', role: 'operator' });
    const res = await request.post('/api/auth/google').send({ credential: 'fake' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, '2fa_setup_required');
    assert.equal(res.body.data.token, undefined);
  });

  it('signs customers straight in', async () => {
    seed({ email: 'newcomer@example.com', role: 'customer' });
    const res = await request.post('/api/auth/google').send({ credential: 'fake' });
    assert.equal(res.body.data.status, 'authenticated');
    assert.ok(res.body.data.token);
  });

  it('signs staff straight in when OTP is turned off', async () => {
    requireOtp = false;
    seed({ email: 'newcomer@example.com', role: 'operator' });
    const res = await request.post('/api/auth/google').send({ credential: 'fake' });
    assert.equal(res.body.data.status, 'authenticated');
  });
});
