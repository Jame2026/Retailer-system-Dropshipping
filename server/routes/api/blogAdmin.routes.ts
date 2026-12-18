import { Router } from 'express';
import { blogAdminController as c } from '../../controllers/blogAdmin.controller.js';
import { authAdmin, requireStaff } from '../../middleware/authAdmin.js';

/** Admin blog (DS-54), mounted at /api/admin/blog. Staff write posts; every change is audited. */
const router = Router();

router.use(authAdmin, requireStaff);

router.get('/', c.list);
router.post('/', c.create);
router.get('/:id', c.show);
router.put('/:id', c.update);
router.delete('/:id', c.remove);

export default router;
