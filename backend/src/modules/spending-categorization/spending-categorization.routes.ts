import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { CategorizationController } from './controllers/categorization.controller.js';
import {
  batchClassifySchema,
  classifySchema,
  overrideCategorySchema,
} from './validators/categorization.schema.js';

const router = Router();

router.use(requireAuth);
router.get('/categories', CategorizationController.listCategories);
router.post('/classify', validateRequest(classifySchema), CategorizationController.classify);
router.post('/batch-classify', validateRequest(batchClassifySchema), CategorizationController.batchClassify);
router.post('/override', validateRequest(overrideCategorySchema), CategorizationController.override);

export default router;
