import { param, route } from '../../shared/utils/route.js';
import { listTransactionsSchema } from './transaction.schema.js';
import { TransactionService } from './transaction.service.js';

export const TransactionController = {
  list: route(
    (req) => TransactionService.list(req.user!.id, listTransactionsSchema.parse({ query: req.query }).query),
    'Transactions retrieved'
  ),
  create: route((req) => TransactionService.create(req.user!.id, req.body), 'Transaction added', 201),
  update: route((req) => TransactionService.update(req.user!.id, param(req, 'id'), req.body), 'Transaction updated'),
  remove: route((req) => TransactionService.remove(req.user!.id, param(req, 'id')), 'Transaction deleted'),
  analytics: route((req) => TransactionService.analytics(req.user!.id), 'Spending analytics calculated'),
};
