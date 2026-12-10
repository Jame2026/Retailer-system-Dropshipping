// ── Query Keys ──
// Single source of truth for cache keys. Use these everywhere so
// invalidation/prefetching stays consistent across the app shell.
export const queryKeys = {
  auth: {
    me: ['auth', 'me'] as const,
  },
  notifications: ['notifications'] as const,
  orders: {
    list: (filters: Record<string, unknown>) => ['orders', 'list', filters] as const,
    detail: (id: string) => ['orders', 'detail', id] as const,
    myProducts: ['orders', 'myProducts'] as const,
  },
  catalog: {
    storefrontMeta: ['catalog', 'storefrontMeta'] as const,
    storefrontProducts: (params: Record<string, unknown>) => ['catalog', 'storefrontProducts', params] as const,
    storefrontProduct: (id: string) => ['catalog', 'storefrontProduct', id] as const,
    mappings: (page: number, limit: number, search?: string, filter?: string) =>
      ['catalog', 'mappings', { page, limit, search, filter }] as const,
  },
} as const;