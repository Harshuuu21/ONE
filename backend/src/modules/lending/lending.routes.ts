import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/authMiddleware.js';
import { idempotent } from '../../middleware/idempotency.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { LendingController } from './lending.controller.js';
import { contributeSchema, createRequestSchema, disputeSchema, repaySchema, resolveDisputeSchema } from './lending.schema.js';

const router = Router();

router.use(requireAuth);
router.get('/', LendingController.list);
router.get('/summary', LendingController.summary);
router.get('/limit', LendingController.limit);
router.post('/', idempotent, validateRequest(createRequestSchema), LendingController.create);
router.get('/:id', LendingController.get);
router.delete('/:id', LendingController.cancel);
router.post('/:id/contribute', idempotent, validateRequest(contributeSchema), LendingController.contribute);
router.post('/:id/accept', LendingController.accept);
router.post('/:id/repay', validateRequest(repaySchema), LendingController.repay);
router.post('/:id/dispute', validateRequest(disputeSchema), LendingController.dispute);
router.post('/:id/resolve', requireRole('ADMIN'), validateRequest(resolveDisputeSchema), LendingController.resolve);

export default router;
