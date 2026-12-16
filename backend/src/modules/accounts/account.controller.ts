import { route } from '../../shared/utils/route.js';
import { AccountService } from './account.service.js';

export const AccountController = {
  list: route((req) => AccountService.list(req.user!.id), 'Accounts retrieved'),
};
