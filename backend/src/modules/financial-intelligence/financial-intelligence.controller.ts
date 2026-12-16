import { route } from '../../shared/utils/route.js';
import { FinancialIntelligenceService } from './financial-intelligence.service.js';

export const FinancialIntelligenceController = {
  picture: route(
    async (req) => (await FinancialIntelligenceService.getPicture(req.user!.id)).picture,
    'Financial picture calculated'
  ),
  refresh: route((req) => FinancialIntelligenceService.refresh(req.user!.id), 'Financial picture refreshed'),
  snapshots: route(
    (req) => FinancialIntelligenceService.listSnapshots(req.user!.id, String(req.query.period ?? 'MONTHLY')),
    'Snapshots retrieved'
  ),
  signals: route((req) => FinancialIntelligenceService.listSignals(req.user!.id), 'Signals retrieved'),
};
