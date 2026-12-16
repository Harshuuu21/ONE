import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { SearchController } from './search.controller.js';

const router = Router();

router.get('/', requireAuth, SearchController.search);

export default router;
