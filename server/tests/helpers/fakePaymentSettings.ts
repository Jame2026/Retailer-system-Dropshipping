// In-memory stand-in for prisma.paymentSettings and prisma.adminAuditLog, plus the
// env a payments test needs. Imported first so these are set before config/env.ts runs.

process.env.DATABASE_URL ||= 'postgresql://test:test@127.0.0.1:5432/test';
process.env.JWT_SECRET ||= 'test-secret-for-payments-32chars-min';
process.env.CJ_API_KEY ||= 'test-cj-key';
// A fixed 32-byte key, so sealed values are reproducible within a run.
process.env.PAYMENT_SETTINGS_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');
process.env.STRIPE_SECRET_KEY = '';
process.env.STRIPE_WEBHOOK_SECRET = '';
process.env.NODE_ENV = 'test';

export type SettingsRow = Record<string, any>;

export const settingsRows = new Map<string, SettingsRow>();
export const auditRows: SettingsRow[] = [];

export const fakePaymentSettings = {
  async findUnique({ where }: any) {
    const row = settingsRows.get(where.provider);
    return row ? { ...row } : null;
  },
  async upsert({ where, create, update }: any) {
    const existing = settingsRows.get(where.provider);
    const next = existing
      ? { ...existing, ...stripUndefined(update), updatedAt: new Date() }
      : { createdAt: new Date(), updatedAt: new Date(), ...withDefaults(create) };
    settingsRows.set(where.provider, next);
    return { ...next };
  },
};

export const fakeAuditLog = {
  async create({ data }: any) {
    auditRows.push({ id: `a${auditRows.length + 1}`, createdAt: new Date(), ...data });
    return { ...auditRows[auditRows.length - 1] };
  },
  async findMany() {
    return auditRows.map((r) => ({ ...r }));
  },
};

function stripUndefined(data: Record<string, any>): Record<string, any> {
  return Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
}

function withDefaults(data: Record<string, any>): Record<string, any> {
  return {
    mode: 'TEST',
    enabled: false,
    currency: 'USD',
    statementDescriptor: null,
    publishableKey: '',
    secretKeyEncrypted: null,
    webhookSecretEncrypted: null,
    updatedBy: null,
    ...stripUndefined(data),
  };
}

export async function installPaymentFakes() {
  const { prisma } = await import('../../database/client.js');
  Object.defineProperty(prisma, 'paymentSettings', { value: fakePaymentSettings, configurable: true });
  Object.defineProperty(prisma, 'adminAuditLog', { value: fakeAuditLog, configurable: true });
}

export async function resetPaymentSettings() {
  settingsRows.clear();
  auditRows.length = 0;
  const mod = await import('../../services/paymentSettings.service.js');
  mod.invalidatePaymentSettings();
}
