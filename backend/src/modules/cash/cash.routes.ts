import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { CashController } from './cash.controller.js';
import { countCashSchema } from './cash.schema.js';

const router = Router();

router.use(requireAuth);
router.get('/', CashController.overview);
router.post('/count', validateRequest(countCashSchema), CashController.count);

export default router;
