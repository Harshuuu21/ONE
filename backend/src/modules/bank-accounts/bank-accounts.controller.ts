import { param, route } from '../../shared/utils/route.js';
import { BankAccountsService } from './bank-accounts.service.js';

export const BankAccountsController = {
  discover: route(
    (req) => BankAccountsService.discover(req.user!.id, req.body.providerId, req.body.correlationId),
    'Accounts discovered'
  ),
  link: route((req) => BankAccountsService.link(req.user!.id, req.body), 'Accounts linked', 201),
  list: route((req) => BankAccountsService.list(req.user!.id), 'Linked accounts retrieved'),
  delink: route((req) => BankAccountsService.delink(req.user!.id, param(req, 'id')), 'Account delinked'),
  sync: route((req) => BankAccountsService.sync(req.user!.id), 'Bank data refreshed'),
};
