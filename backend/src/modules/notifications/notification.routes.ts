import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { NotificationController } from './notification.controller.js';

const router = Router();

router.use(requireAuth);
router.get('/', NotificationController.list);
router.post('/read-all', NotificationController.markAllRead);
router.post('/:id/read', NotificationController.markRead);

export default router;
