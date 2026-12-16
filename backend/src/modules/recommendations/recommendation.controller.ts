import { param, route } from '../../shared/utils/route.js';
import { RecommendationService } from './recommendation.service.js';

export const RecommendationController = {
  list: route((req) => RecommendationService.list(req.user!.id), 'Recommendations retrieved'),
  respond: route(
    (req) => RecommendationService.respond(req.user!.id, param(req, 'id'), req.body.status),
    'Recommendation updated'
  ),
};
