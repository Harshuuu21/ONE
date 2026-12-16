import { registerBankSyncHandlers } from '../modules/bank-accounts/bank-accounts.handlers.js';
import { registerDemoPeerHandlers } from '../modules/demo-data/demo-data.handlers.js';
import { registerIntelligenceHandlers } from '../modules/financial-intelligence/financial-intelligence.handlers.js';
import { registerNotificationHandlers } from '../modules/notifications/notification.handlers.js';
import { registerRecommendationHandlers } from '../modules/recommendations/recommendation.handlers.js';
import { registerReputationHandlers } from '../modules/reputation/reputation.handlers.js';

/** Connects every module to the event bus. Call once, before anything publishes. */
export function registerEventHandlers() {
  registerBankSyncHandlers();
  registerIntelligenceHandlers();
  registerRecommendationHandlers();
  registerReputationHandlers();
  registerNotificationHandlers();
  registerDemoPeerHandlers();
}
