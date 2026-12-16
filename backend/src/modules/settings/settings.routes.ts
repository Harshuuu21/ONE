import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { SettingsController } from './settings.controller.js';
import { createMandateSchema, updatePreferencesSchema, verifyIdentitySchema } from './settings.schema.js';

const router = Router();

router.use(requireAuth);
router.get('/setup-status', SettingsController.setupStatus);
router.post('/setup-status/complete', SettingsController.completeSetup);
router.get('/preferences', SettingsController.getPreferences);
router.patch('/preferences', validateRequest(updatePreferencesSchema), SettingsController.updatePreferences);
router.get('/identity', SettingsController.listIdentity);
router.post('/identity', validateRequest(verifyIdentitySchema), SettingsController.verifyIdentity);
router.get('/autopay', SettingsController.listMandates);
router.post('/autopay', validateRequest(createMandateSchema), SettingsController.createMandate);
router.post('/autopay/:id/confirm', SettingsController.confirmMandate);
router.delete('/autopay/:id', SettingsController.cancelMandate);
router.get('/activity', SettingsController.activity);

export default router;
