import { param, route } from '../../shared/utils/route.js';
import { AuditTrail } from '../audit/audit.service.js';
import { listAuditSchema, listEventsSchema } from './events-admin.schema.js';
import { EventsAdminService } from './events-admin.service.js';

export const EventsAdminController = {
  list: route((req) => EventsAdminService.list(listEventsSchema.parse(req.query)), 'Events retrieved'),
  summary: route(() => EventsAdminService.summary(), 'Delivery summary retrieved'),
  replay: route((req) => EventsAdminService.replay(req.user!.id, param(req, 'id')), 'Delivery queued again'),
  audit: route((req) => AuditTrail.list(listAuditSchema.parse(req.query)), 'Audit log retrieved'),
};
