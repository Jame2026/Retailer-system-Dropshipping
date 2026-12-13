import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import supertest from 'supertest';
import jwt from 'jsonwebtoken';

process.env.DATABASE_URL ||= 'postgresql://test:test@127.0.0.1:5432/test';
process.env.JWT_SECRET ||= 'test-secret-for-active-user-32chars';
process.env.CJ_API_KEY ||= 'test-cj-key';
process.env.NODE_ENV = 'test';

type Row = { id: string; email: string; role: string; isActive: boolean };
const users = new Map<string, Row>();
let dbDown = false;
let request: ReturnType<typeof supertest>;

const sign = (id: string, role: string, alg: jwt.Algorithm = 'HS256') =>
  jwt.sign({ adminId: id, email: 'x@example.com', role, purpose: 'access' }, process.env.JWT_SECRET as string, { algorithm: alg });
const get = (token: string) => request.get('/staff').set('Authorization', `Bearer ${token}`);

before(async () => {
  const { prisma } = await import('../database/client.js');
  const fake = {
    async findUnique({ where }: { where: { id: string } }) {
      if (dbDown) throw new Error('db down');
      const u = users.get(where.id);
      return u ? { ...u } : null;
    },
  };
  Object.defineProperty(prisma, 'adminUser', { value: fake, configurable: true });
  const { authAdmin, requireStaff } = await import('../middleware/authAdmin.js');
  const app = express();
  app.get('/staff', authAdmin, requireStaff, (req, res) => res.json({ role: (req as any).user.role }));
  app.use((err: Error, _q: express.Request, res: express.Response, _n: express.NextFunction) => {
    res.status(500).json({ error: err.message });
  });
  request = supertest(app);
});
describe('authAdmin checks the account, not just the token', () => {
  it('uses the role from the database, not the token', async () => {
    users.set('a1', { id: 'a1', email: 'real@example.com', role: 'operator', isActive: true });
    const res = await get(sign('a1', 'customer'));
    assert.equal(res.status, 200);
    assert.equal(res.body.role, 'operator');
  });

  it('refuses a demoted account even with an old staff token', async () => {
    users.set('a2', { id: 'a2', email: 'd@example.com', role: 'customer', isActive: true });
    assert.equal((await get(sign('a2', 'superadmin'))).status, 403);
  });

  it('refuses a disabled account', async () => {
    users.set('a3', { id: 'a3', email: 'off@example.com', role: 'operator', isActive: false });
    assert.equal((await get(sign('a3', 'operator'))).status, 401);
  });

  it('refuses a deleted account', async () => {
    assert.equal((await get(sign('gone', 'operator'))).status, 401);
  });

  it('only accepts HS256 tokens', async () => {
    users.set('a4', { id: 'a4', email: 'h@example.com', role: 'operator', isActive: true });
    assert.equal((await get(sign('a4', 'operator', 'HS512'))).status, 401);
  });

  it('reports a database outage as a server error, not a bad login', async () => {
    users.set('a5', { id: 'a5', email: 'o@example.com', role: 'operator', isActive: true });
    dbDown = true;
    const res = await get(sign('a5', 'operator'));
    dbDown = false;
    assert.equal(res.status, 500);
  });
});