import { Router } from 'express';
import { newsletterAdminController as c } from '../../controllers/newsletterAdmin.controller.js';
import { authAdmin, requireStaff } from '../../middleware/authAdmin.js';

/** Admin newsletter list (DS-56), mounted at /api/admin/newsletter. Deletes and exports are audited. */
const router = Router();

router.use(authAdmin, requireStaff);

router.get('/', c.list);
router.get('/export', c.exportCsv);
router.delete('/:id', c.remove);

export default router;
