import { Router } from 'express';
import { notificationController } from '../../controllers/notification.controller.js';
import { authAdmin, requireStaff } from '../../middleware/authAdmin.js';

const router = Router();

router.use(authAdmin, requireStaff);

router.get('/', notificationController.list.bind(notificationController));
router.post('/read', notificationController.markRead.bind(notificationController));

export default router;
