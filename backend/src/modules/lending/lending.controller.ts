import { param, route } from '../../shared/utils/route.js';
import { LendingService } from './lending.service.js';

export const LendingController = {
  list: route((req) => LendingService.listPool(req.user!.id), 'Lending requests retrieved'),
  get: route((req) => LendingService.get(req.user!.id, param(req, 'id')), 'Lending request retrieved'),
  summary: route((req) => LendingService.summary(req.user!.id), 'Lending summary retrieved'),
  limit: route((req) => LendingService.limit(req.user!.id), 'Borrowing limit calculated'),
  create: route((req) => LendingService.createRequest(req.user!.id, req.body), 'Request approved for matching (sandbox)', 201),
  contribute: route(
    (req) => LendingService.contribute(req.user!.id, param(req, 'id'), req.body.amount),
    'Contribution recorded (sandbox)'
  ),
  accept: route((req) => LendingService.accept(req.user!.id, param(req, 'id')), 'Agreement accepted (sandbox)'),
  repay: route(
    (req) => LendingService.repay(req.user!.id, param(req, 'id'), req.body.idempotencyKey),
    'Installment repaid (sandbox)'
  ),
  cancel: route((req) => LendingService.cancel(req.user!.id, param(req, 'id')), 'Request cancelled'),
  dispute: route((req) => LendingService.dispute(req.user!.id, param(req, 'id'), req.body.reason), 'Dispute opened'),
  resolve: route((req) => LendingService.resolveDispute(req.user!.id, param(req, 'id'), req.body), 'Dispute resolved'),
};
