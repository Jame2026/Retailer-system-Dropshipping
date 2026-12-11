import { Router } from 'express';
import { paymentController } from '../../controllers/payment.controller.js';

/** Public storefront payment configuration (DS-37), mounted at /api/payments. */
const router = Router();

router.get('/config', paymentController.publicConfig.bind(paymentController));

export default router;
