// In-memory stand-in for the parts of prisma.order / skuMapping / fulfillment the order flow uses.
// Each updateMany is applied synchronously, like a single conditional UPDATE in Postgres.

process.env.DATABASE_URL ||= 'postgresql://test:test@127.0.0.1:5432/test';
process.env.JWT_SECRET ||= 'test-secret-for-order-flow-32chars';
process.env.CJ_API_KEY ||= 'test-cj-key';
process.env.NODE_ENV = 'test';

export type Row = Record<string, any> & { id: string; status: string };

export const orders = new Map<string, Row>();
export const items = new Map<string, Row[]>();
export const mappings = new Map<string, Record<string, any>>();
export const fulfillments: Row[] = [];
export const appSettings = new Map<string, string>();
export const webhookEvents: Row[] = [];

function matchValue(actual: any, cond: any): boolean {
  if (cond === null) return actual === null || actual === undefined;
  if (cond instanceof Date) return actual instanceof Date && actual.getTime() === cond.getTime();
  if (cond && typeof cond === 'object') {
    if ('in' in cond) return cond.in.includes(actual);
    if ('not' in cond) return !matchValue(actual, cond.not);
    if ('lt' in cond) return actual instanceof Date && actual < cond.lt;
    if ('lte' in cond) return actual <= cond.lte;
  }
  return actual === cond;
}

export function matches(row: Row, where: Record<string, any> = {}): boolean {
  return Object.entries(where).every(([k, cond]) => {
    if (k === 'OR') return (cond as any[]).some((w) => matches(row, w));
    if (k === 'AND') return (cond as any[]).every((w) => matches(row, w));
    return matchValue(row[k], cond);
  });
}

function applyData(row: Row, data: Record<string, any>) {
  for (const [k, v] of Object.entries(data)) {
    if (v && typeof v === 'object' && 'increment' in v) row[k] = (row[k] ?? 0) + v.increment;
    else row[k] = v;
  }
}

export const fakeOrder = {
  findUnique({ where, include }: any) {
    const row = orders.get(where.id);
    if (!row) return Promise.resolve(null);
    return Promise.resolve({
      ...row,
      ...(include?.items ? { items: items.get(row.id) ?? [] } : {}),
      ...(include?.fulfillments ? { fulfillments: fulfillments.filter((f) => f.orderId === row.id) } : {}),
    });
  },
  findFirst({ where, include }: any) {
    for (const row of orders.values()) if (matches(row, where)) return fakeOrder.findUnique({ where: { id: row.id }, include });
    return Promise.resolve(null);
  },
  findMany({ where }: any = {}) {
    return Promise.resolve([...orders.values()].filter((r) => matches(r, where)).map((r) => ({ ...r })));
  },
  updateMany({ where, data }: any) {
    let count = 0;
    for (const row of orders.values()) {
      if (matches(row, where)) {
        applyData(row, data);
        count++;
      }
    }
    return Promise.resolve({ count });
  },
  update({ where, data }: any) {
    const row = orders.get(where.id);
    if (!row) return Promise.reject(new Error('not found'));
    applyData(row, data);
    return Promise.resolve({ ...row });
  },
};

export const fakeSkuMapping = {
  findMany({ where }: any = {}) {
    const wanted = where?.storeSku?.in as string[] | undefined;
    return Promise.resolve(
      [...mappings.values()]
        .filter((m) => (!wanted || wanted.includes(m.storeSku)) && (where?.isActive === undefined || m.isActive === where.isActive))
        .map((m) => ({ ...m }))
    );
  },
  findUnique({ where }: any) {
    const m = mappings.get(where.storeSku);
    if (!m || (where.isActive !== undefined && m.isActive !== where.isActive)) return Promise.resolve(null);
    return Promise.resolve({ ...m });
  },
};

export const fakeFulfillment = {
  upsert({ where, create, update }: any) {
    const existing = fulfillments.find((f) => f.id === where.id);
    if (existing) Object.assign(existing, update);
    else fulfillments.push({ id: `f${fulfillments.length + 1}`, ...create });
    return Promise.resolve();
  },
  create({ data }: any) {
    fulfillments.push({ id: `f${fulfillments.length + 1}`, ...data });
    return Promise.resolve();
  },
  update({ where, data }: any) {
    Object.assign(fulfillments.find((f) => f.id === where.id) ?? {}, data);
    return Promise.resolve();
  },
};

// Without this, code that reads a runtime setting opens a real connection and the
// test only passes because the lookup is wrapped in a try/catch.
export const fakeAppSetting = {
  findUnique({ where }: any) {
    const value = appSettings.get(where.key);
    return Promise.resolve(value === undefined ? null : { key: where.key, value });
  },
  findMany({ where }: any = {}) {
    const prefix = where?.key?.startsWith as string | undefined;
    const rows = [...appSettings.entries()].filter(([k]) => !prefix || k.startsWith(prefix)).map(([key, value]) => ({ key, value }));
    return Promise.resolve(rows);
  },
  upsert({ where, create, update }: any) {
    const value = String(update?.value ?? create?.value ?? '');
    appSettings.set(where.key, value);
    return Promise.resolve({ key: where.key, value });
  },
};

export const fakeWebhookEvent = {
  create({ data }: any) {
    if (webhookEvents.some((event) => event.provider === data.provider && event.eventId === data.eventId)) {
      const error: any = new Error('Unique constraint');
      error.code = 'P2002';
      return Promise.reject(error);
    }
    const row = { id: `we${webhookEvents.length + 1}`, ...data };
    webhookEvents.push(row);
    return Promise.resolve(row);
  },
};
export async function installFakes() {
  const { prisma } = await import('../../database/client.js');
  Object.defineProperty(prisma, 'order', { value: fakeOrder, configurable: true });
  Object.defineProperty(prisma, 'skuMapping', { value: fakeSkuMapping, configurable: true });
  Object.defineProperty(prisma, 'fulfillment', { value: fakeFulfillment, configurable: true });
  Object.defineProperty(prisma, 'appSetting', { value: fakeAppSetting, configurable: true });
  Object.defineProperty(prisma, 'webhookEvent', { value: fakeWebhookEvent, configurable: true });
}

let n = 0;
export function seedOrder(partial: Partial<Row> = {}, lines: Array<Partial<Row>> = [{ storeSku: 'SKU-1', quantity: 1 }]): Row {
  const id = partial.id ?? `o${++n}`;
  const row: Row = {
    id,
    orderNumber: `#${1000 + n}`,
    status: 'PENDING_HOLD',
    dispatchLockedAt: null,
    supplierOrderId: null,
    supplierType: null,
    retryCount: 0,
    lastErrorReason: null,
    releasedAt: null,
    customerEmail: 'c@example.com',
    customerPhone: null,
    shippingName: 'A B',
    shippingAddress1: '1 Main St',
    shippingAddress2: null,
    shippingCity: 'Austin',
    shippingProvince: 'Texas',
    shippingZip: '78701',
    shippingCountry: 'United States',
    shippingCountryCode: 'US',
    ...partial,
  };
  orders.set(id, row);
  items.set(id, lines.map((l, i) => ({ id: `${id}-i${i}`, orderId: id, externalVariantId: null, quantity: 1, ...l }) as Row));
  return row;
}

export function seedMapping(storeSku: string, partial: Record<string, any> = {}) {
  mappings.set(storeSku, {
    id: `m-${storeSku}`,
    storeSku,
    isActive: true,
    primarySupplier: 'CJ',
    primarySupplierSku: `CJ-${storeSku}`,
    primarySupplierPid: 'PID-1',
    primarySupplierVid: null,
    primaryCostPrice: 5,
    primaryShippingCost: 2,
    backupSupplier: null,
    backupSupplierSku: null,
    backupSupplierPid: null,
    backupSupplierVid: null,
    backupCostPrice: null,
    backupShippingCost: 0,
    ...partial,
  });
}

export function resetStore() {
  appSettings.clear();
  webhookEvents.length = 0;
  orders.clear();
  items.clear();
  mappings.clear();
  fulfillments.length = 0;
}
