import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { newsletterService } from '../services/newsletterService.js';
import { queryKeys } from '../query/queryKeys.js';

/** Newsletter (DS-56). */

export function useSubscribe() {
  return useMutation({
    mutationFn: ({ email, website }: { email: string; website?: string }) => newsletterService.subscribe(email, website),
  });
}

export function useSubscribers(params: { page: number; search?: string }) {
  return useQuery({
    queryKey: queryKeys.newsletter.list(params),
    queryFn: () => newsletterService.adminList(params),
    placeholderData: keepPreviousData,
  });
}

export function useDeleteSubscriber() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => newsletterService.adminDelete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.newsletter.all }),
  });
}

/** The server's own words (e.g. "Please enter a valid email address.") beat a generic failure. */
export function newsletterErrorMessage(error: unknown): string {
  const status = (error as { status?: number } | null)?.status;
  if (status === 429) return 'Too many tries from this connection. Please try again in an hour.';
  const details = (error as { details?: Array<{ message?: string }> } | null)?.details;
  const detail = Array.isArray(details) ? details.find((d) => d.message)?.message : undefined;
  return detail || (error instanceof Error ? error.message : 'Something went wrong. Please try again.');
}
