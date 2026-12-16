import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/authMiddleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { FeatureFlagController } from './feature-flag.controller.js';
import { setFlagSchema } from './feature-flag.schema.js';

const router = Router();

router.use(requireAuth, requireRole('ADMIN'));
router.get('/', FeatureFlagController.list);
router.put('/:key', validateRequest(setFlagSchema), FeatureFlagController.set);

export default router;
