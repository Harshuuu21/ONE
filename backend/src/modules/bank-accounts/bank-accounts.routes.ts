import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { BankAccountsController } from './bank-accounts.controller.js';
import { discoverAccountsSchema, linkAccountsSchema } from './bank-accounts.schema.js';

const router = Router();

router.use(requireAuth);
router.get('/linked', BankAccountsController.list);
router.post('/discover', validateRequest(discoverAccountsSchema), BankAccountsController.discover);
router.post('/accounts/link', validateRequest(linkAccountsSchema), BankAccountsController.link);
router.delete('/accounts/:id', BankAccountsController.delink);
router.post('/sync', BankAccountsController.sync);

export default router;
