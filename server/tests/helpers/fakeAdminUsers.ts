import jwt from 'jsonwebtoken';

// In-memory stand-in for prisma.adminUser, shared by the auth lockdown tests.
// Rows are mutated in place so a later request sees the same demotion/logout state.

export type Row = {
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
  createdAt?: Date;
};

export const users = new Map<string, Row>();
let nextId = 1;

export function seed(partial: Partial<Row> & { email: string; role: string }): Row {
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
    createdAt: new Date(),
    ...partial,
  };
  users.set(row.id, row);
  return row;
}

export const fakeAdminUser = {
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
  async findMany(args?: { skip?: number; take?: number; select?: Record<string, boolean> }) {
    const start = args?.skip ?? 0;
    const end = args?.take ? start + args.take : undefined;
    const slice = [...users.values()].slice(start, end);
    if (!args?.select) return slice;
    return slice.map((u) => {
      const picked: Record<string, unknown> = {};
      for (const [k, on] of Object.entries(args.select!)) {
        if (on) picked[k] = (u as any)[k];
      }
      return picked;
    });
  },
  async count() {
    return users.size;
  },
};

export function tokenFor(row: Row): string {
  return jwt.sign(
    { adminId: row.id, email: row.email, role: row.role, tokenVersion: row.tokenVersion, purpose: 'access' },
    process.env.JWT_SECRET as string
  );
}
