import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { DashboardController } from './dashboard.controller.js';

const router = Router();

router.use(requireAuth);
router.get('/briefing', DashboardController.briefing);
router.get('/calendar', DashboardController.calendar);
router.get('/reports', DashboardController.reports);
router.get('/journey', DashboardController.journey);

export default router;
