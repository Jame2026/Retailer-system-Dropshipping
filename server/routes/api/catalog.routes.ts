import { Router } from 'express';
import { catalogController } from '../../controllers/catalog.controller.js';
import { europeTrendingController } from '../../controllers/europeTrending.controller.js';
import { authAdmin, requireStaff } from '../../middleware/authAdmin.js';

const router = Router();

router.get('/products', catalogController.getStorefrontProducts.bind(catalogController));
router.get('/products/:id', catalogController.getStorefrontProductById.bind(catalogController));
router.get('/categories', catalogController.getStorefrontMeta.bind(catalogController));
router.get('/trending', catalogController.getTrending.bind(catalogController));
router.get('/trending/europe', europeTrendingController.getEuropeTrending);

router.get('/mappings', authAdmin, requireStaff, catalogController.getMappings.bind(catalogController));
router.post('/mappings', authAdmin, requireStaff, catalogController.saveMapping.bind(catalogController));
router.delete('/mappings/:id', authAdmin, requireStaff, catalogController.deleteMapping.bind(catalogController));

router.post('/pricing-preview', authAdmin, requireStaff, catalogController.calculatePricePreview.bind(catalogController));
router.get('/pricing-rules', authAdmin, requireStaff, catalogController.getPricingRules.bind(catalogController));
router.post('/pricing-rules', authAdmin, requireStaff, catalogController.savePricingRules.bind(catalogController));

export default router;
