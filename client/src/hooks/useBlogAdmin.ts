import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { blogService } from '../services/blogService.js';
import { queryKeys } from '../query/queryKeys.js';
import type { BlogPostInput, BlogPostStatus } from '../types/blog.types.js';

export interface AdminPostFilters {
  page: number;
  status?: BlogPostStatus;
  search?: string;
}

export function useAdminPosts(filters: AdminPostFilters) {
  return useQuery({
    queryKey: queryKeys.blog.adminList({ ...filters }),
    queryFn: () => blogService.adminList({ ...filters, limit: 20 }),
    placeholderData: keepPreviousData,
  });
}

export function useAdminPost(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.blog.adminPost(id ?? 'new'),
    queryFn: () => blogService.adminGet(id as string),
    enabled: Boolean(id),
    // The editor owns the form once loaded; a background refetch must not overwrite typing.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

/** Any change can alter what shoppers see, so the public blog cache is dropped too. */
function useInvalidateBlog() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['blog'] });
}

export function useSaveBlogPost() {
  const invalidate = useInvalidateBlog();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: Partial<BlogPostInput> }) =>
      id ? blogService.adminUpdate(id, input) : blogService.adminCreate(input as BlogPostInput),
    onSuccess: invalidate,
  });
}

export function useDeleteBlogPost() {
  const invalidate = useInvalidateBlog();
  return useMutation({ mutationFn: (id: string) => blogService.adminDelete(id), onSuccess: invalidate });
}

/** The server's own words (validation or a 409 slug clash) are clearer than a generic failure. */
export function blogErrorMessage(error: unknown): string {
  const details = (error as { details?: Array<{ message?: string }> } | null)?.details;
  const detail = Array.isArray(details) ? details.find((d) => d.message)?.message : undefined;
  return detail || (error instanceof Error ? error.message : 'Something went wrong');
}
