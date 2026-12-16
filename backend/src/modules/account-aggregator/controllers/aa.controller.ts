import { param, route } from '../../../shared/utils/route.js';
import { AAProviderFactory } from '../adapters/providers/provider.factory.js';
import { AAService } from '../services/aa.service.js';

export const AAController = {
  providers: route(async () => AAProviderFactory.list(), 'Account Aggregators retrieved'),
  initiate: route((req) => AAService.initiate(req.user!.id, req.body.providerId), 'Linking session started', 201),
  cancel: route(
    (req) => AAService.cancel(req.user!.id, param(req, 'id'), req.body.reason),
    'Linking session cancelled'
  ),
  connections: route((req) => AAService.listConnections(req.user!.id), 'Connections retrieved'),
  status: route((req) => AAService.status(req.user!.id, param(req, 'id')), 'Connection status retrieved'),
};
