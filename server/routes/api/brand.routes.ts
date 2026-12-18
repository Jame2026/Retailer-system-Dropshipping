import { Router } from 'express';
import { brandController as c } from '../../controllers/brand.controller.js';
import { authAdmin, requireStaff } from '../../middleware/authAdmin.js';

/** Brand settings (DS-57). Mounted at /api: anyone may read; staff may change, audited. */
const router = Router();

router.get('/brand', c.show);
router.put('/admin/brand', authAdmin, requireStaff, c.update);

export default router;
