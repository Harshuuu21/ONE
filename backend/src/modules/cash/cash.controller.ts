import { route } from '../../shared/utils/route.js';
import { CashService } from './cash.service.js';

export const CashController = {
  overview: route((req) => CashService.overview(req.user!.id), 'Cash retrieved'),
  count: route((req) => CashService.count(req.user!.id, req.body.amount), 'Cash updated'),
};
