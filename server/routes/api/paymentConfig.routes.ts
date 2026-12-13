import { Router } from 'express';
import { paymentController } from '../../controllers/payment.controller.js';

const router = Router();

router.get('/config', paymentController.publicConfig.bind(paymentController));

export default router;
