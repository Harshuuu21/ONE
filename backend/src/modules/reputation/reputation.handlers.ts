import { EventBus } from '../../shared/events/event-bus.js';
import { DeliveredEvent, EventType } from '../../shared/events/event-types.js';
import { ReputationService } from './reputation.service.js';

interface Award {
  rule: string; // Points and dimension come from the reputation policy
  dedupeKey: (e: DeliveredEvent) => string;
  reason: (e: DeliveredEvent) => string;
  when?: (e: DeliveredEvent) => boolean;
}

const once = (name: string) => (e: DeliveredEvent) => `${name}:${e.aggregateId}:${e.userId}`;

const AWARDS: Partial<Record<EventType, Award>> = {
  'post.created': { rule: 'POST_CREATED', dedupeKey: once('post'), reason: (e) => `Posted "${e.payload.title}"` },
  'post.replied': {
    rule: 'REPLY_CREATED',
    dedupeKey: (e) => `reply:${e.payload.replyId}`,
    reason: (e) => `Replied to "${e.payload.title}"`,
    when: (e) => e.payload.postAuthorId !== e.userId,
  },
  'post.helpful': {
    rule: 'HELPFUL_VOTE_RECEIVED',
    dedupeKey: (e) => `helpful:${e.aggregateId}:${e.payload.voterId}`,
    reason: (e) => `"${e.payload.title}" was marked helpful`,
  },
  'group.created': { rule: 'GROUP_CREATED', dedupeKey: once('group'), reason: (e) => `Started the group ${e.payload.name}` },
  'group.joined': { rule: 'GROUP_JOINED', dedupeKey: once('group-join'), reason: (e) => `Joined the group ${e.payload.name}` },
  'circle.created': { rule: 'CIRCLE_CREATED', dedupeKey: once('circle'), reason: (e) => `Started the circle ${e.payload.name}` },
  'circle.joined': { rule: 'CIRCLE_JOINED', dedupeKey: once('circle-join'), reason: (e) => `Joined the circle ${e.payload.name}` },
  'circle.contributed': {
    rule: 'CIRCLE_CONTRIBUTED',
    dedupeKey: (e) => `circle-pledge:${e.payload.contributionId}`,
    reason: (e) => `Added to the circle ${e.payload.name}`,
  },
  'lending.backed': {
    rule: 'LOAN_BACKED',
    dedupeKey: (e) => `backed:${e.payload.contributionId}`,
    reason: (e) => `Backed "${e.payload.reason}"`,
  },
  'lending.completed': {
    rule: 'LOAN_COMPLETED',
    dedupeKey: once('loan-completed'),
    reason: (e) => `Fully repaid "${e.payload.reason}"`,
  },
  'lending.defaulted': {
    rule: 'LOAN_DEFAULTED',
    dedupeKey: once('loan-defaulted'),
    reason: (e) => `Did not repay "${e.payload.reason}"`,
  },
  'goal.completed': {
    rule: 'GOAL_COMPLETED',
    dedupeKey: once('goal'),
    reason: (e) => `Reached the goal ${e.payload.title}`,
    when: (e) => !e.payload.isDemo,
  },
};

export function registerReputationHandlers() {
  EventBus.on('reputation.award', [...(Object.keys(AWARDS) as EventType[]), 'lending.repaid'], async (event) => {
    if (!event.userId) return;
    const { payload } = event;
    if (event.type === 'lending.repaid') {
      const rule = payload.onTime ? 'REPAID_ON_TIME' : 'REPAID_LATE';
      const reason = `Paid installment ${payload.number} ${payload.onTime ? 'on time' : 'late'}`;
      await ReputationService.award(event.userId, rule, `repayment:${payload.repaymentId}`, reason);
      return;
    }
    const award = AWARDS[event.type]!;
    if (award.when && !award.when(event)) return;
    await ReputationService.award(event.userId, award.rule, award.dedupeKey(event), award.reason(event));
  });
}
