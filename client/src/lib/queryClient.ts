import { QueryClient } from '@tanstack/react-query';

// ── Query Client ──
// Shared cache for the whole app shell. Server state lives here so pages,
// layouts, and components reuse one cached copy instead of re-fetching.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: 2,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
    mutations: {
      retry: 1,
    },
  },
});