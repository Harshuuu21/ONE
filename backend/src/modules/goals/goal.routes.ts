import { Router } from 'express';
import { GoalController } from './goal.controller.js';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createGoalSchema,
  updateGoalSchema,
  contributeGoalSchema,
} from './goal.schema.js';

const router = Router();

router.use(requireAuth);

router.get('/', GoalController.listGoals);
router.post('/', validateRequest(createGoalSchema), GoalController.createGoal);
router.post('/regenerate', GoalController.regenerateGoals);
router.patch('/:id', validateRequest(updateGoalSchema), GoalController.updateGoal);
router.post('/:id/contribute', validateRequest(contributeGoalSchema), GoalController.contributeGoal);
router.delete('/:id', GoalController.deleteGoal);

export default router;
