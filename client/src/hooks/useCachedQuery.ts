import { createEffect, createSignal } from 'solid-js';
import { clientApiCache, CacheResult } from '../services/apiCache';
export interface UseCachedQueryOptions<T> {
  key: string;
  fetcher: (signal?: AbortSignal) => Promise<T>;
  ttlMs?: number;
  staleTimeMs?: number;
  group?: string;
  enabled?: boolean;
  onSuccess?: (data: T) => void;
  onError?: (err: any) => void;
}
export function useCachedQuery<T>({
  key,
  fetcher,
  ttlMs = 180_000,
  group,
  enabled = true,
  onSuccess,
  onError
}: UseCachedQueryOptions<T>) {
  const initialCache: CacheResult<T> | null = clientApiCache.getWithStatus<T>(key, ttlMs);
  const [data, setData] = createSignal<T | null>(initialCache?.data ?? null);
  const [loading, setLoading] = createSignal(!initialCache && enabled);
  const [isRefreshing, setIsRefreshing] = createSignal(initialCache?.isStale ?? false);
  const [isStale, setIsStale] = createSignal(initialCache?.isStale ?? false);
  const [error, setError] = createSignal<string | null>(null);
  const executeFetch = async (forceRefresh = false): Promise<T | null> => {
    if (!enabled) return null;
    const cacheResult = clientApiCache.getWithStatus<T>(key, ttlMs);
    if (!forceRefresh && cacheResult && !cacheResult.isStale) {
      setData(() => cacheResult.data);
      setIsStale(false);
      setLoading(false);
      setIsRefreshing(false);
      setError(null);
      return cacheResult.data;
    }
    if (cacheResult) {
      setData(() => cacheResult.data);
      setIsStale(cacheResult.isStale);
      setIsRefreshing(true);
      setLoading(false);
    } else {
      setLoading(true);
      setIsRefreshing(false);
    }
    setError(null);
    try {
      const result = await clientApiCache.dedupeAndCache<T>(key, fetcher, {
        ttlMs,
        forceRefresh,
        group
      });
      setData(() => result);
      setIsStale(false);
      setError(null);
      onSuccess?.(result);
      return result;
    } catch (err: any) {
      if (err.name === 'CanceledError' || err.message === 'canceled') return null;
      const message = err?.message || 'Failed to load data. Please check your connection.';
      setError(message);
      onError?.(err);
      return null;
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };
  createEffect(() => {
    void executeFetch();
  });
  return {
    data,
    loading,
    isRefreshing,
    isStale,
    error,
    refetch: executeFetch
  };
}
