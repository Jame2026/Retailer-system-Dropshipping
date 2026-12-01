import { Router } from 'express';
import { orderController } from '../../controllers/order.controller.js';
import { customerOrderController } from '../../controllers/customerOrder.controller.js';
import { authAdmin, optionalAuth, requireStaff } from '../../middleware/authAdmin.js';

const router = Router();

// Static routes first — must come before any /:id patterns
router.get('/my', authAdmin, customerOrderController.getMyOrders.bind(customerOrderController));
router.get('/my/products', authAdmin, customerOrderController.getPreviouslyOrderedProducts.bind(customerOrderController));
router.post('/simulate', optionalAuth, orderController.simulateOrder.bind(orderController));
router.post('/override', authAdmin, requireStaff, orderController.manualOverride.bind(orderController));

router.get('/', authAdmin, requireStaff, orderController.getOrders.bind(orderController));

// Dynamic /:id routes after all static routes
router.get('/:id', authAdmin, orderController.getOrderById.bind(orderController));
router.post('/:id/reorder', authAdmin, customerOrderController.reorderOrder.bind(customerOrderController));
router.post('/:id/cancel', authAdmin, customerOrderController.cancelMyOrder.bind(customerOrderController));
router.post('/:id/retry', authAdmin, requireStaff, orderController.retryOrder.bind(orderController));
router.post('/:id/sync-cj', authAdmin, requireStaff, orderController.syncCjStatus.bind(orderController));
router.patch('/:id/address', authAdmin, requireStaff, orderController.updateAddress.bind(orderController));

export default router;
