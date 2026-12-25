import { EventBus } from '../../shared/events/event-bus.js';
import { RecommendationService } from './recommendation.service.js';

export function registerRecommendationHandlers() {
  EventBus.on(
    'recommendations.refresh',
    ['intelligence.updated', 'user.onboarded', 'goal.created', 'goal.updated', 'goal.completed', 'phones.changed'],
    async ({ userId }) => {
      if (userId) await RecommendationService.refresh(userId);
    }
  );
}
