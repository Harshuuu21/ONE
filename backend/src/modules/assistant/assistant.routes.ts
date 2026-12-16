import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { AssistantController } from './assistant.controller.js';
import { sendMessageSchema } from './assistant.schema.js';

const router = Router();

router.use(requireAuth);
router.get('/messages', AssistantController.history);
router.post('/messages', validateRequest(sendMessageSchema), AssistantController.send);
router.delete('/messages', AssistantController.clear);

export default router;
