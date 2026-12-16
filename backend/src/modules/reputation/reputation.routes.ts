import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { ReputationController } from './reputation.controller.js';

const router = Router();

router.get('/', requireAuth, ReputationController.profile);

export default router;
