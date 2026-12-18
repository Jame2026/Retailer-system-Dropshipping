/** Blog shapes as the API returns them (DS-54). */

export type BlogPostStatus = 'DRAFT' | 'PUBLISHED';

/** A published post as shoppers see it in the list. */
export interface BlogListItem {
  slug: string;
  title: string;
  excerpt: string;
  /** An https link, or an API path such as /api/blog/posts/:id/cover?v=... */
  coverUrl: string | null;
  coverAlt: string;
  publishedAt: string | null;
  authorName: string;
  readingMinutes: number;
}

export interface BlogPostView extends BlogListItem {
  content: string;
}

export interface BlogPage<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** What the admin editor loads and saves. */
export interface AdminBlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  coverUrl: string | null;
  coverAlt: string;
  status: BlogPostStatus;
  publishedAt: string | null;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export type AdminBlogListItem = Omit<AdminBlogPost, 'content'> & { readingMinutes: number };

/**
 * A save request. `coverImage`: leave out to keep the current cover, null to remove it,
 * or a new upload (data URL) / https link.
 */
export interface BlogPostInput {
  title: string;
  slug?: string;
  excerpt: string;
  content: string;
  coverImage?: string | null;
  coverAlt?: string | null;
  status: BlogPostStatus;
}
