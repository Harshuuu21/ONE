import { route } from '../../../shared/utils/route.js';
import { SpendingAnalyticsService } from '../../spending-analytics/services/spending-analytics.service.js';
import { CategorizationService } from '../services/categorization.service.js';

export const CategorizationController = {
  listCategories: route(async () => CategorizationService.listCategories(), 'Categories retrieved'),
  classify: route((req) => CategorizationService.classify(req.user!.id, req.body), 'Transaction categorized'),
  batchClassify: route(
    (req) => CategorizationService.classifyBatch(req.user!.id, req.body.transactions),
    'Transactions categorized'
  ),
  override: route(
    (req) =>
      SpendingAnalyticsService.correctCategory(req.user!.id, req.body.transactionId, {
        newCategory: req.body.category,
        rememberMerchantMapping: req.body.remember,
      }),
    'Transaction category updated'
  ),
};
