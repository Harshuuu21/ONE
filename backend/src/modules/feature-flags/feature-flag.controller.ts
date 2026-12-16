import { param, route } from '../../shared/utils/route.js';
import { FeatureFlagService } from './feature-flag.service.js';

export const FeatureFlagController = {
  list: route(() => FeatureFlagService.list(), 'Feature flags retrieved'),
  set: route(
    (req) => FeatureFlagService.set(param(req, 'key'), req.body.enabled, req.user!.id),
    'Feature flag updated'
  ),
};
