import { param, route } from '../../../shared/utils/route.js';
import { DemoDataService } from '../../demo-data/demo-data.service.js';
import { CategorizationService } from '../../spending-categorization/services/categorization.service.js';
import { SpendingAnalyticsService } from '../services/spending-analytics.service.js';
import { periodQuerySchema, spendingTransactionsQuerySchema } from '../spending-analytics.schema.js';

export const SpendingController = {
  categories: route(async () => CategorizationService.listCategories(), 'Categories retrieved'),
  distribution: route(
    (req) => SpendingAnalyticsService.getDistribution(req.user!.id, periodQuerySchema.parse(req.query)),
    'Spending distribution calculated'
  ),
  regenerateDemo: route(async (req) => {
    await DemoDataService.regenerateTransactions(req.user!.id);
    return SpendingAnalyticsService.getDistribution(req.user!.id, { period: req.body.period });
  }, 'Demo spending regenerated; your own transactions were not changed'),
  summary: route(
    (req) => SpendingAnalyticsService.getSummary(req.user!.id, periodQuerySchema.parse(req.query)),
    'Spending summary calculated'
  ),
  transactions: route(
    (req) => SpendingAnalyticsService.getTransactions(req.user!.id, spendingTransactionsQuerySchema.parse(req.query)),
    'Spending transactions retrieved'
  ),
  correctCategory: route(
    (req) => SpendingAnalyticsService.correctCategory(req.user!.id, param(req, 'id'), req.body),
    'Transaction category updated'
  ),
  merchant: route(
    (req) => SpendingAnalyticsService.getMerchant(req.user!.id, param(req, 'id')),
    'Merchant details retrieved'
  ),
  listMappings: route((req) => SpendingAnalyticsService.listMappings(req.user!.id), 'Merchant mappings retrieved'),
  createMapping: route(
    (req) => SpendingAnalyticsService.createMapping(req.user!.id, req.body),
    'Merchant mapping saved',
    201
  ),
  deleteMapping: route(
    (req) => SpendingAnalyticsService.deleteMapping(req.user!.id, param(req, 'id')),
    'Merchant mapping deleted'
  ),
};
