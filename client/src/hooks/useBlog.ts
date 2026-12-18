import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { blogService } from '../services/blogService.js';
import { queryKeys } from '../query/queryKeys.js';

/** Posts change rarely; five minutes in the browser keeps paging back and forth instant. */
const BLOG_STALE_MS = 5 * 60_000;
export const BLOG_PAGE_SIZE = 9;

export function usePublishedPosts(page: number) {
  return useQuery({
    queryKey: queryKeys.blog.published(page),
    queryFn: ({ signal }) => blogService.listPublished(page, BLOG_PAGE_SIZE, signal),
    staleTime: BLOG_STALE_MS,
    placeholderData: keepPreviousData,
    retry: 1,
  });
}

export function usePublishedPost(slug: string) {
  return useQuery({
    queryKey: queryKeys.blog.post(slug),
    queryFn: ({ signal }) => blogService.getPublished(slug, signal),
    staleTime: BLOG_STALE_MS,
    // A missing post is an answer, not a hiccup: do not retry a 404.
    retry: (count, error) => !isNotFound(error) && count < 1,
  });
}

/** The API client rejects with a plain Error carrying the HTTP status. */
export const isNotFound = (error: unknown) => (error as { status?: number } | null)?.status === 404;

export function formatPostDate(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}
