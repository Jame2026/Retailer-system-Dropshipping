import { Router } from 'express';
import { savedProductController } from '../../controllers/savedProduct.controller.js';
import { authAdmin } from '../../middleware/authAdmin.js';

const router = Router();

router.use(authAdmin);

router.get('/', savedProductController.index.bind(savedProductController));
router.post('/', savedProductController.store.bind(savedProductController));
router.post('/sync', savedProductController.sync.bind(savedProductController));
router.delete('/:idOrSku', savedProductController.destroy.bind(savedProductController));
router.delete('/', savedProductController.clear.bind(savedProductController));

export default router;
