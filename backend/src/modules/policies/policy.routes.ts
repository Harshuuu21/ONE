import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/authMiddleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { PolicyController } from './policy.controller.js';
import { publishPolicySchema } from './policy.schema.js';

const router = Router();

router.use(requireAuth, requireRole('ADMIN'));
router.get('/', PolicyController.list);
router.get('/:key', PolicyController.history);
router.post('/:key', validateRequest(publishPolicySchema), PolicyController.publish);

export default router;
