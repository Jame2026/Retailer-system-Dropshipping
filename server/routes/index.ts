import { Router } from 'express';
import orderRoutes from './api/order.routes.js';
import catalogRoutes from './api/catalog.routes.js';
import sourcingRoutes from './api/sourcing.routes.js';
import authRoutes from './api/auth.routes.js';
import couponRoutes from './api/coupon.routes.js';
import reviewRoutes from './api/review.routes.js';
import shippingRoutes from './api/shipping.routes.js';
import savedProductRoutes from './api/savedProduct.routes.js';
import notificationRoutes from './api/notification.routes.js';
import paymentAdminRoutes from './api/paymentAdmin.routes.js';
import paymentConfigRoutes from './api/paymentConfig.routes.js';
import blogRoutes from './api/blog.routes.js';
import blogAdminRoutes from './api/blogAdmin.routes.js';
import newsletterRoutes from './api/newsletter.routes.js';
import newsletterAdminRoutes from './api/newsletterAdmin.routes.js';
import brandRoutes from './api/brand.routes.js';
import supplierWebhookRoutes from './webhooks/supplier.routes.js';
import stripeWebhookRoutes from './webhooks/stripe.routes.js';
import { apiLimiter } from '../middleware/rateLimit.js';

const router = Router();

router.use('/api', apiLimiter);

router.use('/api/auth', authRoutes);
router.use('/api/orders', orderRoutes);
router.use('/api/catalog', catalogRoutes);
router.use('/api/sourcing', sourcingRoutes);
router.use('/api/shipping', shippingRoutes);
router.use('/api/coupons', couponRoutes);
router.use('/api/reviews', reviewRoutes);
router.use('/api/saved-products', savedProductRoutes);
router.use('/api/notifications', notificationRoutes);
// Public: the storefront asks which publishable key and currency to use (DS-37).
router.use('/api/payments', paymentConfigRoutes);
router.use('/api/admin/payments', paymentAdminRoutes);
router.use('/api/blog', blogRoutes);
router.use('/api/admin/blog', blogAdminRoutes);
router.use('/api/newsletter', newsletterRoutes);
router.use('/api/admin/newsletter', newsletterAdminRoutes);
router.use('/api', brandRoutes);

router.use('/webhooks/cj', supplierWebhookRoutes);
router.use('/webhooks/stripe', stripeWebhookRoutes);

router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'Retailer Dropshipping Backend',
  });
});

export default router;
