import { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '../middleware/authAdmin.js';
import { createHttpError } from '../services/reorder.helpers.js';
import { blogService, type BlogActor } from '../services/blog.service.js';
import { toAdminListItem, toAdminPost } from '../utils/blogView.js';
import {
  blogIdParamSchema,
  createBlogPostSchema,
  listAdminPostsSchema,
  updateBlogPostSchema,
} from '../validators/blog.validator.js';

/** Admin blog API (DS-54), mounted at /api/admin/blog behind authAdmin + requireStaff. */

function actorOf(req: AuthenticatedRequest): BlogActor {
  if (!req.user) throw createHttpError('Authentication required.', 401);
  return { adminId: req.user.adminId, email: req.user.email };
}

export const blogAdminController = {
  async list(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const params = listAdminPostsSchema.parse(req.query);
      const result = await blogService.listAll(params);
      return res.status(200).json({ success: true, data: { ...result, items: result.items.map(toAdminListItem) } });
    } catch (error) {
      return next(error);
    }
  },

  async show(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = blogIdParamSchema.parse(req.params);
      const post = await blogService.getById(id);
      if (!post) return res.status(404).json({ success: false, error: 'Post not found' });
      return res.status(200).json({ success: true, data: toAdminPost(post) });
    } catch (error) {
      return next(error);
    }
  },

  async create(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const input = createBlogPostSchema.parse(req.body);
      const post = await blogService.create(input, actorOf(req));
      return res.status(201).json({ success: true, data: toAdminPost(post) });
    } catch (error) {
      return next(error);
    }
  },

  async update(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = blogIdParamSchema.parse(req.params);
      const input = updateBlogPostSchema.parse(req.body);
      const post = await blogService.update(id, input, actorOf(req));
      return res.status(200).json({ success: true, data: toAdminPost(post) });
    } catch (error) {
      return next(error);
    }
  },

  async remove(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = blogIdParamSchema.parse(req.params);
      await blogService.remove(id, actorOf(req));
      return res.status(200).json({ success: true });
    } catch (error) {
      return next(error);
    }
  },
};
