import { EventBus } from '../../shared/events/event-bus.js';
import { FinancialIntelligenceService } from './financial-intelligence.service.js';

/** Any change to money recalculates the member's snapshots and signals. */
export function registerIntelligenceHandlers() {
  EventBus.on(
    'intelligence.refresh',
    [
      'demo-data.initialized', 'bank.linked', 'bank.delinked',
      'transaction.created', 'transaction.updated', 'transaction.deleted', 'transactions.imported',
      'goal.contributed', 'goal.deleted', 'trip.funded', 'trip.deleted',
      'lending.backed', 'lending.activated', 'lending.repaid', 'lending.cancelled',
    ],
    async ({ userId }) => {
      if (userId) await FinancialIntelligenceService.refresh(userId);
    }
  );
}
