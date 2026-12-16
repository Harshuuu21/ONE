import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { ConsentController } from './consent.controller.js';
import { requestConsentSchema, revokeConsentSchema } from './consent.schema.js';

const router = Router();

router.use(requireAuth);
router.get('/', ConsentController.list);
router.post('/request', validateRequest(requestConsentSchema), ConsentController.request);
router.get('/:id', ConsentController.get);
router.post('/:id/approve', ConsentController.approve);
router.post('/:id/reject', ConsentController.reject);
router.post('/:id/revoke', validateRequest(revokeConsentSchema), ConsentController.revoke);

export default router;
