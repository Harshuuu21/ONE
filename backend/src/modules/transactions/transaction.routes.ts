import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { idempotent } from '../../middleware/idempotency.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { TransactionController } from './transaction.controller.js';
import { createTransactionSchema, updateTransactionSchema } from './transaction.schema.js';

const router = Router();

router.use(requireAuth);
router.get('/', TransactionController.list);
router.get('/analytics', TransactionController.analytics);
router.post('/', idempotent, validateRequest(createTransactionSchema), TransactionController.create);
router.patch('/:id', validateRequest(updateTransactionSchema), TransactionController.update);
router.delete('/:id', TransactionController.remove);

export default router;
