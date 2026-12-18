import { z } from 'zod';

/** Same rule as the admin avatar: raster images only. SVG is refused because it can carry script. */
export const COVER_DATA_URL = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;
/** About 600 KB of image once decoded; keeps a post under the 1 MB JSON body limit. */
export const MAX_COVER_LENGTH = 820_000;
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const coverImage = z
  .string()
  .max(MAX_COVER_LENGTH, 'Cover image is too large: the maximum is about 600 KB')
  .refine(
    (v) => COVER_DATA_URL.test(v) || /^https:\/\/[^\s"'<>]+$/i.test(v),
    'Cover image must be an uploaded PNG, JPEG, WebP or GIF, or an https:// link',
  );

const postFields = {
  title: z.string().trim().min(3, 'Title is required').max(160),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(120)
    .regex(SLUG_PATTERN, 'Use lowercase letters, numbers and single dashes')
    .optional()
    .or(z.literal('')),
  excerpt: z.string().trim().min(10, 'Add a short summary (10+ characters)').max(320),
  content: z.string().trim().min(20, 'The post needs some text').max(100_000),
  coverImage: coverImage.nullable().optional(),
  coverAlt: z.string().trim().max(200).nullable().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED']).default('DRAFT'),
};

export const createBlogPostSchema = z.object(postFields);
export const updateBlogPostSchema = z.object(postFields).partial();

export type CreateBlogPostInput = z.infer<typeof createBlogPostSchema>;
export type UpdateBlogPostInput = z.infer<typeof updateBlogPostSchema>;

export const blogIdParamSchema = z.object({ id: z.string().uuid('Unknown post') });
export const blogSlugParamSchema = z.object({ slug: z.string().regex(SLUG_PATTERN).max(120) });

export const listPublicPostsSchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(24).default(9),
});

export const listAdminPostsSchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['DRAFT', 'PUBLISHED']).optional(),
  search: z.string().trim().max(100).optional(),
});
