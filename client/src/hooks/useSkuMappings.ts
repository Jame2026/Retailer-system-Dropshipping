import { useQuery } from '@tanstack/react-query';
import { catalogService } from '../services/catalogService.js';
import { SkuMapping } from '../types/catalog.types.js';
import { PaginatedData } from '../types/api.types.js';
import { queryKeys } from '../query/queryKeys.js';

export function useSkuMappings(page = 1, limit = 50, search?: string, filter?: string) {
  const { data, isLoading, error, refetch } = useQuery<PaginatedData<SkuMapping>>({
    queryKey: queryKeys.catalog.mappings(page, limit, search, filter),
    queryFn: () => catalogService.getMappings(page, limit, search, filter),
  });

  return {
    mappings: data?.items || [],
    total: data?.total || 0,
    loading: isLoading,
    error: (error as Error | null)?.message ?? null,
    refresh: refetch,
  };
}