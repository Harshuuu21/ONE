import { route } from '../../shared/utils/route.js';
import { reportsQuerySchema } from './dashboard.schema.js';
import { DashboardService } from './dashboard.service.js';

export const DashboardController = {
  briefing: route((req) => DashboardService.briefing(req.user!.id), 'Briefing retrieved'),
  calendar: route((req) => DashboardService.calendar(req.user!.id), 'Calendar retrieved'),
  reports: route(
    (req) => DashboardService.reports(req.user!.id, reportsQuerySchema.parse(req.query).months),
    'Reports retrieved'
  ),
  journey: route((req) => DashboardService.journey(req.user!.id), 'Journey retrieved'),
};
