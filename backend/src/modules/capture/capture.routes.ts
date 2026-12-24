import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { CaptureController } from './capture.controller.js';
import { capturePaymentsSchema, registerDeviceSchema } from './capture.schema.js';

const router = Router();

router.post('/payments', validateRequest(capturePaymentsSchema), CaptureController.ingest);

router.use(requireAuth);
router.get('/status', CaptureController.status);
router.post('/devices', validateRequest(registerDeviceSchema), CaptureController.registerDevice);
router.delete('/devices/:id', CaptureController.revokeDevice);

export default router;
