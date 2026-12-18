import { Router } from 'express';
import { newsletterController as c } from '../../controllers/newsletter.controller.js';
import { newsletterLimiter } from '../../middleware/rateLimit.js';

/** Public newsletter sign-up (DS-56), mounted at /api/newsletter. */
const router = Router();

router.post('/subscribe', newsletterLimiter, c.subscribe);

export default router;
