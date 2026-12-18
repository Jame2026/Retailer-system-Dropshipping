import { Request, Response, NextFunction } from 'express';
import { blogService } from '../services/blog.service.js';
import { parseCoverDataUrl, toPublicListItem, toPublicPost } from '../utils/blogView.js';
import { blogIdParamSchema, blogSlugParamSchema, listPublicPostsSchema } from '../validators/blog.validator.js';

/** Public blog API (DS-54): published posts only, shaped by toPublicPost*. */
export const blogController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const { page, limit } = listPublicPostsSchema.parse(req.query);
      const result = await blogService.listPublished(page, limit);
      return res.status(200).json({ success: true, data: { ...result, items: result.items.map(toPublicListItem) } });
    } catch (error) {
      return next(error);
    }
  },

  async show(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = blogSlugParamSchema.safeParse(req.params);
      const post = parsed.success ? await blogService.getPublishedBySlug(parsed.data.slug) : null;
      if (!post) return res.status(404).json({ success: false, error: 'Post not found' });
      return res.status(200).json({ success: true, data: toPublicPost(post) });
    } catch (error) {
      return next(error);
    }
  },

  /** Streams an uploaded cover. The URL carries a version, so it can be cached for a year. */
  async cover(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = blogIdParamSchema.safeParse(req.params);
      const row = parsed.success ? await blogService.getCoverData(parsed.data.id) : null;
      const image = parseCoverDataUrl(row?.coverData ?? null);
      if (!image) return res.status(404).end();
      res.set({
        'Content-Type': image.mime,
        'Cache-Control': 'public, max-age=31536000, immutable',
        // The store runs on another origin than the API; helmet's same-origin default would block the image.
        'Cross-Origin-Resource-Policy': 'cross-origin',
        'X-Content-Type-Options': 'nosniff',
      });
      return res.status(200).send(image.bytes);
    } catch (error) {
      return next(error);
    }
  },
};
