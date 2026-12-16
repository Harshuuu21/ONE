import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { FinancialIntelligenceController } from './financial-intelligence.controller.js';
import { snapshotQuerySchema } from './financial-intelligence.schema.js';

const router = Router();

router.use(requireAuth);
router.get('/', FinancialIntelligenceController.picture);
router.post('/refresh', FinancialIntelligenceController.refresh);
router.get('/snapshots', validateRequest(snapshotQuerySchema), FinancialIntelligenceController.snapshots);
router.get('/signals', FinancialIntelligenceController.signals);

export default router;
