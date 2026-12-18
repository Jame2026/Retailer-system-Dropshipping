import { useContext } from 'react';
import { QueryClient, QueryClientContext, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { brandService } from '../services/brandService.js';
import { queryKeys } from '../query/queryKeys.js';
import { resolveSeason, type LogoSeason } from '../config/brandSeasons.js';
import type { BrandSettings } from '../../../server/shared/contracts.js';

/** Used only when a screen renders the logo outside the app's QueryClientProvider (e.g. a test). */
const STANDALONE_CLIENT = new QueryClient();

/** The logo season admins chose (DS-57). Falls back to Automatic while loading or offline. */
export function useBrand() {
  const client = useContext(QueryClientContext);
  return useQuery(
    {
      queryKey: queryKeys.brand,
      queryFn: () => brandService.get(),
      staleTime: 5 * 60_000,
      retry: 1,
      enabled: Boolean(client),
    },
    client ?? STANDALONE_CLIENT,
  );
}

export function useLogoSeason(): LogoSeason {
  const { data } = useBrand();
  return resolveSeason(data?.logoSeason);
}

export function useSaveBrand() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: BrandSettings) => brandService.update(input),
    onSuccess: (saved) => queryClient.setQueryData(queryKeys.brand, saved),
  });
}
