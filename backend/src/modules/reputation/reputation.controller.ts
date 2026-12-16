import { route } from '../../shared/utils/route.js';
import { ReputationService } from './reputation.service.js';

export const ReputationController = {
  profile: route((req) => ReputationService.getProfile(req.user!.id), 'Reputation retrieved'),
};
