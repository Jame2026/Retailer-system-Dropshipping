import { Router } from 'express';
import { blogController as c } from '../../controllers/blog.controller.js';

/** Public blog (DS-54), mounted at /api/blog. Read-only; only published posts. */
const router = Router();

router.get('/posts', c.list);
router.get('/posts/:id/cover', c.cover);
router.get('/posts/:slug', c.show);

export default router;
