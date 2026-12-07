import { Router } from 'express';
import { couponController } from '../../controllers/coupon.controller.js';
import { authAdmin, requireStaff } from '../../middleware/authAdmin.js';

const router = Router();

router.get('/', couponController.index.bind(couponController));
router.get('/:id', couponController.show.bind(couponController));
router.post('/', authAdmin, requireStaff, couponController.store.bind(couponController));
router.put('/:id', authAdmin, requireStaff, couponController.update.bind(couponController));
router.delete('/:id', authAdmin, requireStaff, couponController.destroy.bind(couponController));

export default router;
