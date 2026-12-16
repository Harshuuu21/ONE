import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { UserController } from './user.controller.js';
import { deleteUserSchema, updateUserSchema } from './user.schema.js';

const router = Router();

router.use(requireAuth);
router.get('/profile', UserController.getProfile);
router.patch('/profile', validateRequest(updateUserSchema), UserController.updateProfile);
router.delete('/profile', validateRequest(deleteUserSchema), UserController.deleteAccount);

export default router;
