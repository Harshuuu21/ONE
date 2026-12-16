import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { DemoDataController } from './demo-data.controller.js';
import { initializeDemoDataSchema, resetDemoDataSchema } from './demo-data.validation.js';

const router = Router();

router.use(requireAuth);
router.get('/status', DemoDataController.status);
router.get('/summary', DemoDataController.summary);
router.post('/initialize', validateRequest(initializeDemoDataSchema), DemoDataController.initialize);
router.post('/reset', validateRequest(resetDemoDataSchema), DemoDataController.reset);
router.delete('/', DemoDataController.remove);

export default router;
