import { param, route } from '../../shared/utils/route.js';
import { AuditTrail } from '../audit/audit.service.js';
import { PreferenceService } from './preference.service.js';
import { SetupStatusService } from './setup-status.service.js';
import { VerificationService } from './verification.service.js';

export const SettingsController = {
  setupStatus: route((req) => SetupStatusService.get(req.user!.id), 'Setup status retrieved'),
  completeSetup: route((req) => SetupStatusService.complete(req.user!.id), 'Setup completed'),
  getPreferences: route((req) => PreferenceService.get(req.user!.id), 'Preferences retrieved'),
  updatePreferences: route((req) => PreferenceService.update(req.user!.id, req.body), 'Preferences saved'),
  listIdentity: route((req) => VerificationService.listIdentity(req.user!.id), 'Identity checks retrieved'),
  verifyIdentity: route((req) => VerificationService.verifyIdentity(req.user!.id, req.body), 'Identity check recorded (sandbox)'),
  listMandates: route((req) => VerificationService.listMandates(req.user!.id), 'Mandates retrieved'),
  createMandate: route((req) => VerificationService.createMandate(req.user!.id, req.body), 'Mandate created (sandbox)', 201),
  confirmMandate: route((req) => VerificationService.confirmMandate(req.user!.id, param(req, 'id')), 'Mandate activated (sandbox)'),
  cancelMandate: route((req) => VerificationService.cancelMandate(req.user!.id, param(req, 'id')), 'Mandate cancelled'),
  activity: route((req) => AuditTrail.list({ userId: req.user!.id }), 'Account activity retrieved'),
};
