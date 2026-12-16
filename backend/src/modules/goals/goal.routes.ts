import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { idempotent } from '../../middleware/idempotency.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { GoalController } from './goal.controller.js';
import { contributeGoalSchema, createGoalSchema, updateGoalSchema } from './goal.schema.js';

const router = Router();

router.use(requireAuth);
router.get('/', GoalController.list);
router.post('/', idempotent, validateRequest(createGoalSchema), GoalController.create);
router.post('/regenerate', GoalController.regenerateDemo);
router.get('/:id', GoalController.get);
router.patch('/:id', validateRequest(updateGoalSchema), GoalController.update);
router.post('/:id/contribute', idempotent, validateRequest(contributeGoalSchema), GoalController.contribute);
router.delete('/:id', GoalController.remove);

export default router;
