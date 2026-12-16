import { param, route } from '../../shared/utils/route.js';
import { PolicyService } from './policy.service.js';

export const PolicyController = {
  list: route(() => PolicyService.list(), 'Active policies retrieved'),
  history: route((req) => PolicyService.history(param(req, 'key')), 'Policy history retrieved'),
  publish: route(
    (req) => PolicyService.publish(param(req, 'key'), req.body.config, req.body.changeNote, req.user!.id),
    'Policy version published',
    201
  ),
};
