import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/authMiddleware.js';
import { EventsAdminController } from './events-admin.controller.js';

const router = Router();

router.use(requireAuth, requireRole('ADMIN'));
router.get('/events', EventsAdminController.list);
router.get('/events/summary', EventsAdminController.summary);
router.post('/events/deliveries/:id/replay', EventsAdminController.replay);
router.get('/audit', EventsAdminController.audit);

export default router;
