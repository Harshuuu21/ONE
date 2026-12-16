import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { AccountController } from './account.controller.js';

const router = Router();

router.use(requireAuth);
router.get('/', AccountController.list);

export default router;
