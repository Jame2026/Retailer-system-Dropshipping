import { queryClient } from './queryClient.js';
import { queryKeys } from '../query/queryKeys.js';
import { orderService } from '../services/orderService.js';

// ── Prefetch helpers ──
// Warm the shared cache before a route paints so navigation feels instant.
export function prefetchOrders(filters: Record<string, unknown> = {}) {
  void queryClient.prefetchQuery({
    queryKey: queryKeys.orders.list(filters),
    queryFn: () => orderService.getOrders(filters as any),
  });
}

export function prefetchDashboard() {
  prefetchOrders({ limit: 25 });
}