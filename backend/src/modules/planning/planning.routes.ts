import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { PlanningController } from './planning.controller.js';
import { canAffordTripSchema, canCreateGoalSchema, canLendMoneySchema } from './planning.schema.js';

const router = Router();

router.use(requireAuth);
router.get('/', PlanningController.overview);
router.get('/budget', PlanningController.budget);
router.get('/emergency-fund', PlanningController.emergencyFund);
router.post('/can-afford-trip', validateRequest(canAffordTripSchema), PlanningController.canAffordTrip);
router.post('/can-create-goal', validateRequest(canCreateGoalSchema), PlanningController.canCreateGoal);
router.post('/can-lend-money', validateRequest(canLendMoneySchema), PlanningController.canLendMoney);

export default router;
