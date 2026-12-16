import { Router } from 'express';
import { requireAuth } from '../../../middleware/authMiddleware.js';
import { validateRequest } from '../../../middleware/validateRequest.js';
import { AAController } from '../controllers/aa.controller.js';
import { cancelSessionSchema, initiateConnectionSchema } from '../validators/aa.schema.js';

const router = Router();

router.use(requireAuth);
router.get('/providers', AAController.providers);
router.get('/connections', AAController.connections);
router.post('/connections/initiate', validateRequest(initiateConnectionSchema), AAController.initiate);
router.get('/connections/:id/status', AAController.status);
router.post('/connections/:id/cancel', validateRequest(cancelSessionSchema), AAController.cancel);

export default router;
