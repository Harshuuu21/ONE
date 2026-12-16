import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { SpendingController } from './controllers/spending.controller.js';
import {
  categoryCorrectionSchema,
  createMerchantMappingSchema,
  regenerateDemoSchema,
} from './spending-analytics.schema.js';

const router = Router();

router.use(requireAuth);
router.get('/categories', SpendingController.categories);
router.get('/distribution', SpendingController.distribution);
router.post('/demo/regenerate', validateRequest(regenerateDemoSchema), SpendingController.regenerateDemo);
router.get('/summary', SpendingController.summary);
router.get('/transactions', SpendingController.transactions);
router.patch('/transactions/:id/category', validateRequest(categoryCorrectionSchema), SpendingController.correctCategory);
router.get('/merchant/:id', SpendingController.merchant);
router.get('/merchant-mappings', SpendingController.listMappings);
router.post('/merchant-mappings', validateRequest(createMerchantMappingSchema), SpendingController.createMapping);
router.delete('/merchant-mappings/:id', SpendingController.deleteMapping);

export default router;
