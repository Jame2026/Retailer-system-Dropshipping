import { Router } from 'express';
import { orderController } from '../../controllers/order.controller.js';
import { customerOrderController } from '../../controllers/customerOrder.controller.js';
import { paymentController } from '../../controllers/payment.controller.js';
import { createDemoPayment } from '../../controllers/demoPayment.controller.js';
import { checkoutLimiter, priceCartLimiter } from '../../middleware/rateLimit.js';
import { authAdmin, optionalAuth, requireStaff } from '../../middleware/authAdmin.js';

const router = Router();

// Static routes first � must come before any /:id patterns
router.get('/my', authAdmin, customerOrderController.getMyOrders.bind(customerOrderController));
router.get('/my/products', authAdmin, customerOrderController.getPreviouslyOrderedProducts.bind(customerOrderController));
// Public storefront checkout. Accepts SKUs + quantities only; the server prices the cart
router.post('/price-cart', priceCartLimiter, optionalAuth, orderController.priceCart.bind(orderController));
router.post('/checkout', checkoutLimiter, optionalAuth, orderController.checkout.bind(orderController));

// Staff-only: trusts prices and `financial_status` in the body, so it can create an order
router.post('/simulate', authAdmin, requireStaff, orderController.simulateOrder.bind(orderController));
router.post('/override', authAdmin, requireStaff, orderController.manualOverride.bind(orderController));

router.get('/', authAdmin, requireStaff, orderController.getOrders.bind(orderController));

// Dynamic /:id routes after all static routes
router.get('/:id', authAdmin, orderController.getOrderById.bind(orderController));
// Public: the storefront pays the order it just created. The amount is read from
router.post('/:id/payment-intent', optionalAuth, paymentController.createIntent.bind(paymentController));
router.post('/:id/demo-payment', checkoutLimiter, createDemoPayment);
router.post('/:id/reorder', authAdmin, customerOrderController.reorderOrder.bind(customerOrderController));
router.post('/:id/cancel', authAdmin, customerOrderController.cancelMyOrder.bind(customerOrderController));
router.post('/:id/retry', authAdmin, requireStaff, orderController.retryOrder.bind(orderController));
router.post('/:id/sync-cj', authAdmin, requireStaff, orderController.syncCjStatus.bind(orderController));
router.patch('/:id/address', authAdmin, requireStaff, orderController.updateAddress.bind(orderController));

export default router;
