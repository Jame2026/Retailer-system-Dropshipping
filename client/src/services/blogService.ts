import apiClient from './api.client.js';
import { env } from '../config/env.js';
import type { ApiResponse } from '../types/api.types.js';
import type {
  AdminBlogListItem,
  AdminBlogPost,
  BlogListItem,
  BlogPage,
  BlogPostInput,
  BlogPostStatus,
  BlogPostView,
} from '../types/blog.types.js';

function unwrap<T>(body: ApiResponse<T>): T {
  if (!body.success || body.data === undefined) throw new Error(body.error || 'Unexpected response from the server');
  return body.data;
}

/** Uploaded covers come back as API paths; an https link is used as it is. */
export function resolveCoverUrl(coverUrl: string | null): string | null {
  if (!coverUrl) return null;
  return coverUrl.startsWith('/') ? `${env.VITE_API_BASE_URL}${coverUrl}` : coverUrl;
}

export const blogService = {
  async listPublished(page: number, limit = 9, signal?: AbortSignal) {
    const res = await apiClient.get<ApiResponse<BlogPage<BlogListItem>>>('/api/blog/posts', { params: { page, limit }, signal });
    return unwrap(res.data);
  },

  async getPublished(slug: string, signal?: AbortSignal) {
    const res = await apiClient.get<ApiResponse<BlogPostView>>(`/api/blog/posts/${encodeURIComponent(slug)}`, { signal });
    return unwrap(res.data);
  },

  async adminList(params: { page: number; limit?: number; status?: BlogPostStatus; search?: string }) {
    const res = await apiClient.get<ApiResponse<BlogPage<AdminBlogListItem>>>('/api/admin/blog', { params });
    return unwrap(res.data);
  },

  async adminGet(id: string) {
    const res = await apiClient.get<ApiResponse<AdminBlogPost>>(`/api/admin/blog/${id}`);
    return unwrap(res.data);
  },

  async adminCreate(input: BlogPostInput) {
    const res = await apiClient.post<ApiResponse<AdminBlogPost>>('/api/admin/blog', input);
    return unwrap(res.data);
  },

  async adminUpdate(id: string, input: Partial<BlogPostInput>) {
    const res = await apiClient.put<ApiResponse<AdminBlogPost>>(`/api/admin/blog/${id}`, input);
    return unwrap(res.data);
  },

  async adminDelete(id: string) {
    await apiClient.delete(`/api/admin/blog/${id}`);
  },
};
