import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { RecommendationController } from './recommendation.controller.js';
import { respondSchema } from './recommendation.schema.js';

const router = Router();

router.use(requireAuth);
router.get('/', RecommendationController.list);
router.patch('/:id', validateRequest(respondSchema), RecommendationController.respond);

export default router;
