import { Router } from 'express';
import { shippingController } from '../../controllers/shipping.controller.js';
import { authAdmin, requireStaff } from '../../middleware/authAdmin.js';

const router = Router();

router.post('/calculate', authAdmin, requireStaff, shippingController.calculateFreight.bind(shippingController));

export default router;
