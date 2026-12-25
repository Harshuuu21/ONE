import { assertProductionConfig, ENV } from './config/env.js';
import { registerEventHandlers } from './events/register-handlers.js';
import { ensureStarterCircles } from './modules/community/starter-circles.js';
import { DemoCommunityService } from './modules/demo-data/demo-community.service.js';
import { FeatureFlagService } from './modules/feature-flags/feature-flag.service.js';
import { PolicyService } from './modules/policies/policy.service.js';

/** Everything that must be in place before the first request. Safe to run on every start. */
export async function bootstrap() {
  assertProductionConfig();
  registerEventHandlers();
  await PolicyService.ensureDefaults();
  await FeatureFlagService.ensureDefaults();
  if (ENV.SANDBOX_MODE) await DemoCommunityService.ensure();
  else await ensureStarterCircles();
}
