import type { BlogPost } from '@prisma/client';
import { COVER_DATA_URL } from '../validators/blog.validator.js';

/**
 * Blog post shapes (DS-54). Customer-facing replies go through `toPublicPost*`, which carry
 * no author id, no draft state and never the raw image bytes; admins get `toAdminPost`.
 */

const WORDS_PER_MINUTE = 220;

/** "Hello, Wörld! 2027" -> "hello-world-2027". Empty when nothing usable is left. */
export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '');
}

export function readingMinutes(markdown: string): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

/** Path of an uploaded cover. The version changes with every upload, so browsers may cache it for good. */
export function uploadedCoverPath(postId: string, version: number = Date.now()): string {
  return `/api/blog/posts/${postId}/cover?v=${version}`;
}

export function parseCoverDataUrl(value: string | null): { mime: string; bytes: Buffer } | null {
  if (!value || !COVER_DATA_URL.test(value)) return null;
  const comma = value.indexOf(',');
  const mime = value.slice(5, value.indexOf(';'));
  return { mime, bytes: Buffer.from(value.slice(comma + 1), 'base64') };
}

type ListSource = Pick<
  BlogPost,
  'slug' | 'title' | 'excerpt' | 'content' | 'coverSrc' | 'coverAlt' | 'publishedAt' | 'authorName'
>;

export function toPublicListItem(post: ListSource) {
  return {
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    coverUrl: post.coverSrc,
    coverAlt: post.coverAlt ?? '',
    publishedAt: post.publishedAt?.toISOString() ?? null,
    authorName: post.authorName,
    readingMinutes: readingMinutes(post.content),
  };
}

export function toPublicPost(post: ListSource) {
  return { ...toPublicListItem(post), content: post.content };
}

/** Never includes coverData: the editor shows the cover through coverUrl like every other page. */
export function toAdminPost(post: Omit<BlogPost, 'coverData'>) {
  return {
    id: post.id,
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    content: post.content,
    coverUrl: post.coverSrc,
    coverAlt: post.coverAlt ?? '',
    status: post.status,
    publishedAt: post.publishedAt?.toISOString() ?? null,
    authorName: post.authorName,
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
  };
}

/** The admin list leaves out the body; the editor loads one post in full. */
export function toAdminListItem(post: Omit<BlogPost, 'coverData'>) {
  const { content: _content, ...rest } = toAdminPost(post);
  return { ...rest, readingMinutes: readingMinutes(post.content) };
}
