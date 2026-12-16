import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { FinancialIdentityController } from './financial-identity.controller.js';
import { completeOnboardingSchema, updateFinancialProfileSchema } from './financial-identity.validation.js';

const router = Router();

router.use(requireAuth);
router.get('/profile', FinancialIdentityController.getProfile);
router.put('/profile', validateRequest(updateFinancialProfileSchema), FinancialIdentityController.updateProfile);
router.post('/complete', validateRequest(completeOnboardingSchema), FinancialIdentityController.complete);
router.get('/recommendations', FinancialIdentityController.recommendations);

export default router;
