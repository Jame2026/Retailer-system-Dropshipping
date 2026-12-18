import { randomUUID } from 'node:crypto';
import { Prisma, BlogPostStatus } from '@prisma/client';
import { prisma } from '../database/client.js';
import { createHttpError } from './reorder.helpers.js';
import { AUDIT_ACTIONS, recordAudit } from './auditLog.service.js';
import { slugify, uploadedCoverPath } from '../utils/blogView.js';
import { COVER_DATA_URL, type CreateBlogPostInput, type UpdateBlogPostInput } from '../validators/blog.validator.js';

/** Blog posts (DS-54). Public reads only ever see PUBLISHED posts; the image bytes are never listed. */

export interface BlogActor {
  adminId: string;
  email: string;
}

const WITHOUT_COVER_BYTES = { coverData: true } as const;
const PUBLIC_FIELDS = {
  slug: true, title: true, excerpt: true, content: true, coverSrc: true,
  coverAlt: true, publishedAt: true, authorName: true,
} as const;

const isPublished = () => ({ status: BlogPostStatus.PUBLISHED, publishedAt: { lte: new Date() } });

/** undefined = leave the cover alone, null = remove it, otherwise an upload or an https link. */
function coverChange(postId: string, cover: string | null | undefined) {
  if (cover === undefined) return {};
  if (cover === null) return { coverData: null, coverSrc: null };
  if (COVER_DATA_URL.test(cover)) return { coverData: cover, coverSrc: uploadedCoverPath(postId) };
  return { coverData: null, coverSrc: cover };
}

async function slugTaken(slug: string, exceptId?: string) {
  const found = await prisma.blogPost.findUnique({ where: { slug }, select: { id: true } });
  return Boolean(found && found.id !== exceptId);
}

/** A slug the admin typed must be free; one made from the title gets -2, -3 ... until it is. */
async function resolveSlug(requested: string | undefined, title: string, exceptId?: string) {
  if (requested) {
    if (await slugTaken(requested, exceptId)) throw createHttpError('Another post already uses that URL.', 409);
    return requested;
  }
  const base = slugify(title) || 'post';
  for (let n = 1; n < 50; n++) {
    const candidate = n === 1 ? base : `${base}-${n}`;
    if (!(await slugTaken(candidate, exceptId))) return candidate;
  }
  return `${base}-${randomUUID().slice(0, 8)}`;
}

const summary = (p: { title: string; slug: string; status: BlogPostStatus }) => ({ title: p.title, slug: p.slug, status: p.status });

function rethrowSlugRace(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw createHttpError('Another post already uses that URL.', 409);
  }
  throw error;
}

export const blogService = {
  async listPublished(page: number, limit: number) {
    const where = isPublished();
    const [items, total] = await Promise.all([
      prisma.blogPost.findMany({ where, select: PUBLIC_FIELDS, orderBy: { publishedAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      prisma.blogPost.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
  },

  getPublishedBySlug(slug: string) {
    return prisma.blogPost.findFirst({ where: { slug, ...isPublished() }, select: PUBLIC_FIELDS });
  },

  /** Image tags cannot send the admin token, so covers are served by id for drafts too (ids are random UUIDs). */
  getCoverData(id: string) {
    return prisma.blogPost.findUnique({ where: { id }, select: { coverData: true } });
  },

  async listAll(params: { page: number; limit: number; status?: BlogPostStatus; search?: string }) {
    const where: Prisma.BlogPostWhereInput = {
      ...(params.status ? { status: params.status } : {}),
      ...(params.search ? { title: { contains: params.search, mode: 'insensitive' } } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.blogPost.findMany({
        where, omit: WITHOUT_COVER_BYTES, orderBy: { updatedAt: 'desc' },
        skip: (params.page - 1) * params.limit, take: params.limit,
      }),
      prisma.blogPost.count({ where }),
    ]);
    return { items, total, page: params.page, limit: params.limit, totalPages: Math.max(1, Math.ceil(total / params.limit)) };
  },

  getById(id: string) {
    return prisma.blogPost.findUnique({ where: { id }, omit: WITHOUT_COVER_BYTES });
  },

  async create(input: CreateBlogPostInput, actor: BlogActor) {
    const author = await prisma.adminUser.findUnique({ where: { id: actor.adminId }, select: { name: true } });
    const id = randomUUID();
    const slug = await resolveSlug(input.slug || undefined, input.title);
    const post = await prisma.blogPost
      .create({
        data: {
          id, slug, title: input.title, excerpt: input.excerpt, content: input.content,
          coverAlt: input.coverAlt ?? null, status: input.status,
          publishedAt: input.status === BlogPostStatus.PUBLISHED ? new Date() : null,
          authorId: actor.adminId, authorName: author?.name || actor.email,
          ...coverChange(id, input.coverImage),
        },
        omit: WITHOUT_COVER_BYTES,
      })
      .catch(rethrowSlugRace);
    await recordAudit({ actorId: actor.adminId, actorEmail: actor.email, action: AUDIT_ACTIONS.blogPostCreated, targetType: 'blog_post', targetId: id, after: summary(post) });
    return post;
  },

  async update(id: string, input: UpdateBlogPostInput, actor: BlogActor) {
    const before = await prisma.blogPost.findUnique({ where: { id }, omit: WITHOUT_COVER_BYTES });
    if (!before) throw createHttpError('Post not found.', 404);
    const slug = input.slug ? await resolveSlug(input.slug, before.title, id) : undefined;
    const publishing = input.status === BlogPostStatus.PUBLISHED && !before.publishedAt;
    const post = await prisma.blogPost
      .update({
        where: { id },
        data: {
          ...(slug ? { slug } : {}),
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.excerpt !== undefined ? { excerpt: input.excerpt } : {}),
          ...(input.content !== undefined ? { content: input.content } : {}),
          ...(input.coverAlt !== undefined ? { coverAlt: input.coverAlt } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(publishing ? { publishedAt: new Date() } : {}),
          ...coverChange(id, input.coverImage),
        },
        omit: WITHOUT_COVER_BYTES,
      })
      .catch(rethrowSlugRace);
    await recordAudit({ actorId: actor.adminId, actorEmail: actor.email, action: AUDIT_ACTIONS.blogPostUpdated, targetType: 'blog_post', targetId: id, before: summary(before), after: summary(post) });
    return post;
  },

  async remove(id: string, actor: BlogActor) {
    const before = await prisma.blogPost.findUnique({ where: { id }, select: { title: true, slug: true, status: true } });
    if (!before) throw createHttpError('Post not found.', 404);
    await prisma.blogPost.delete({ where: { id } });
    await recordAudit({ actorId: actor.adminId, actorEmail: actor.email, action: AUDIT_ACTIONS.blogPostDeleted, targetType: 'blog_post', targetId: id, before: summary(before) });
  },
};
