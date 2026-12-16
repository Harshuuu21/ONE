import { param, route } from '../../shared/utils/route.js';
import { ConsentService } from './consent.service.js';

export const ConsentController = {
  request: route((req) => ConsentService.request(req.user!.id, req.body), 'Consent requested', 201),
  list: route((req) => ConsentService.list(req.user!.id), 'Consents retrieved'),
  get: route((req) => ConsentService.get(req.user!.id, param(req, 'id')), 'Consent retrieved'),
  approve: route((req) => ConsentService.decide(req.user!.id, param(req, 'id'), true), 'Consent approved'),
  reject: route((req) => ConsentService.decide(req.user!.id, param(req, 'id'), false), 'Consent declined'),
  revoke: route(
    (req) => ConsentService.revoke(req.user!.id, param(req, 'id'), req.body.reason),
    'Consent revoked. ONE will not fetch any more bank data.'
  ),
};
