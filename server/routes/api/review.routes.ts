import { Router } from 'express';
import { reviewController } from '../../controllers/review.controller.js';
import { authAdmin, requireStaff } from '../../middleware/authAdmin.js';

const router = Router();

router.get('/', reviewController.index.bind(reviewController));
router.get('/:id', reviewController.show.bind(reviewController));
router.post('/', authAdmin, requireStaff, reviewController.store.bind(reviewController));
router.put('/:id', authAdmin, requireStaff, reviewController.update.bind(reviewController));
router.delete('/:id', authAdmin, requireStaff, reviewController.destroy.bind(reviewController));

export default router;
