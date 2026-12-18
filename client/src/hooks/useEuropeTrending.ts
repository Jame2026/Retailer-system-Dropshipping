import { useQuery } from '@tanstack/react-query';
import { catalogService } from '../services/catalogService.js';
import { queryKeys } from '../query/queryKeys.js';
import type { EuropeTrendingResult } from '../types/trending.types.js';

/** The server rebuilds the list once a day; an hour in the browser avoids needless refetches. */
const TRENDING_STALE_MS = 60 * 60_000;

export function useEuropeTrending() {
  return useQuery<EuropeTrendingResult>({
    queryKey: queryKeys.catalog.europeTrending,
    queryFn: ({ signal }) => catalogService.getEuropeTrending(signal),
    staleTime: TRENDING_STALE_MS,
    retry: 1,
  });
}
