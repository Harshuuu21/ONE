import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { idempotent } from '../../middleware/idempotency.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { TripController } from './trip.controller.js';
import { createTripSchema, fundTripSchema, tripExpenseSchema, updateTripSchema } from './trip.schema.js';

const router = Router();

router.use(requireAuth);
router.get('/', TripController.list);
router.get('/suggestions', TripController.suggestions);
router.post('/', idempotent, validateRequest(createTripSchema), TripController.create);
router.patch('/:id', validateRequest(updateTripSchema), TripController.update);
router.post('/:id/fund', idempotent, validateRequest(fundTripSchema), TripController.fund);
router.post('/:id/expenses', idempotent, validateRequest(tripExpenseSchema), TripController.addExpense);
router.delete('/:id', TripController.remove);

export default router;
