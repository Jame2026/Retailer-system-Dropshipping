import { Router } from 'express';
import { webhookController } from '../../controllers/webhook.controller.js';
import { verifyCjWebhook } from '../../middleware/verifyCjWebhook.js';

const router = Router();

const handle = webhookController.handleSupplierWebhook.bind(webhookController);
router.post('/', verifyCjWebhook, handle);
router.post('/cj', verifyCjWebhook, handle);

export default router;
