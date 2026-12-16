import { route } from '../../shared/utils/route.js';
import { FinancialIdentityService } from './financial-identity.service.js';

export const FinancialIdentityController = {
  getProfile: route((req) => FinancialIdentityService.getProfile(req.user!.id), 'Financial profile retrieved'),
  updateProfile: route(
    (req) => FinancialIdentityService.updateProfile(req.user!.id, req.body),
    'Financial profile saved'
  ),
  complete: route(
    (req) => FinancialIdentityService.completeOnboarding(req.user!.id, req.body),
    'Financial onboarding completed',
    201
  ),
  recommendations: route(
    (req) => FinancialIdentityService.getRecommendations(req.user!.id),
    'Recommendations retrieved'
  ),
};
