import { useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { catalogService, StorefrontMeta } from '../services/catalogService.js';
import { queryKeys } from '../query/queryKeys.js';

export function useStorefrontMeta() {
  const forceRefreshRef = useRef(false);
  const query = useQuery<StorefrontMeta>({
    queryKey: queryKeys.catalog.storefrontMeta,
    queryFn: () => {
      const forceRefresh = forceRefreshRef.current;
      forceRefreshRef.current = false;
      return catalogService.getStorefrontMeta(forceRefresh);
    },
    staleTime: 5 * 60_000,
  });

  const retry = async () => {
    forceRefreshRef.current = true;
    await query.refetch();
  };

  return { ...query, retry };
}
