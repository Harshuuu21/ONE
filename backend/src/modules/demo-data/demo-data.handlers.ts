import { EventBus } from '../../shared/events/event-bus.js';
import { FeatureFlagService } from '../feature-flags/feature-flag.service.js';
import { DemoCommunityService } from './demo-community.service.js';

/** Lets demo members play the other side of a sandbox loan. Off when the flag is off. */
export function registerDemoPeerHandlers() {
  EventBus.on('demo-peers.lending', ['lending.matching', 'lending.agreement-ready'], async (event) => {
    if (!event.aggregateId || !(await FeatureFlagService.isEnabled('lending.demo-peers'))) return;
    if (event.type === 'lending.matching') await DemoCommunityService.fundRequest(event.aggregateId);
    else await DemoCommunityService.acceptAgreement(event.aggregateId);
  });
}
