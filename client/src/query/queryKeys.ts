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
  blog: {
    published: (page: number) => ['blog', 'published', page] as const,
    post: (slug: string) => ['blog', 'post', slug] as const,
    admin: ['blog', 'admin'] as const,
    adminList: (params: Record<string, unknown>) => ['blog', 'admin', 'list', params] as const,
    adminPost: (id: string) => ['blog', 'admin', 'post', id] as const,
  },
  brand: ['brand'] as const,
  newsletter: {
    all: ['newsletter'] as const,
    list: (params: Record<string, unknown>) => ['newsletter', 'list', params] as const,
  },
  catalog: {
    storefrontMeta: ['catalog', 'storefrontMeta'] as const,
    storefrontProducts: (params: Record<string, unknown>) => ['catalog', 'storefrontProducts', params] as const,
    storefrontProduct: (id: string) => ['catalog', 'storefrontProduct', id] as const,
    europeTrending: ['catalog', 'europeTrending'] as const,
    mappings: (page: number, limit: number, search?: string, filter?: string) =>
      ['catalog', 'mappings', { page, limit, search, filter }] as const,
  },
} as const;