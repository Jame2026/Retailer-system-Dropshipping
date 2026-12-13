import { Router } from 'express';
import { paymentAdminController as c } from '../../controllers/paymentAdmin.controller.js';
import { authAdmin, requireStaff, requireSuperadmin } from '../../middleware/authAdmin.js';

const router = Router();

router.use(authAdmin, requireStaff);

router.get('/settings', c.getSettings.bind(c));
router.put('/settings', requireSuperadmin, c.updateSettings.bind(c));
router.post('/settings/test-connection', requireSuperadmin, c.testConnection.bind(c));

router.get('/webhook-info', c.getWebhookInfo.bind(c));
router.get('/disputes', c.getDisputes.bind(c));

router.get('/', c.getPayments.bind(c));
router.get('/:orderId', c.getPayment.bind(c));
router.post('/:orderId/refund', requireSuperadmin, c.refund.bind(c));

export default router;
