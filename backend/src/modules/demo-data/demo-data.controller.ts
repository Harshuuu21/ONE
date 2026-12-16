import { route } from '../../shared/utils/route.js';
import { DemoDataService } from './demo-data.service.js';

export const DemoDataController = {
  initialize: route(
    (req) => DemoDataService.initialize(req.user!.id, { persona: req.body.persona, force: req.body.force }),
    'Demo data ready',
    201
  ),
  status: route((req) => DemoDataService.getStatus(req.user!.id), 'Demo data status retrieved'),
  summary: route((req) => DemoDataService.getSummary(req.user!.id), 'Demo data summary retrieved'),
  reset: route(
    (req) => DemoDataService.initialize(req.user!.id, { persona: req.body.persona, force: true }),
    'Demo data regenerated; your own records were not changed'
  ),
  remove: route((req) => DemoDataService.remove(req.user!.id), 'Demo data removed'),
};
