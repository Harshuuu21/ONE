import { EventBus } from '../../shared/events/event-bus.js';
import { DeliveredEvent, EventType } from '../../shared/events/event-types.js';
import { inr } from '../../shared/utils/money.js';
import { NotificationInput, NotificationPriority, NotificationService } from './notification.service.js';

/** A message, sent to the event's own member unless `userId` says otherwise. */
type Draft = Omit<NotificationInput, 'userId' | 'dedupeKey'> & { userId?: string; key?: string };
type Build = (e: DeliveredEvent) => Draft | Draft[];

const toLenders = (e: DeliveredEvent, draft: Draft): Draft[] =>
  (e.payload.lenderIds as string[]).map((userId) => ({ ...draft, userId }));

const SIGNAL_PRIORITY: Record<string, NotificationPriority> = { CRITICAL: 'HIGH', WARNING: 'NORMAL' };

const MESSAGES: Partial<Record<EventType, Build>> = {
  'user.registered': () => ({
    category: 'FINANCE',
    title: 'Welcome to ONE',
    body: 'Finish setup to link an account and get your first insights.',
    link: '/setup',
  }),
  'bank.linked': ({ payload }) => ({
    category: 'FINANCE',
    title: `${payload.count} bank account${payload.count === 1 ? '' : 's'} linked`,
    body: `${(payload.banks as string[]).join(', ')} can now be read once you approve a consent.`,
    link: '/wallet',
  }),
  'bank.delinked': ({ payload }) => ({
    category: 'FINANCE',
    title: `${payload.bankName} was removed`,
    body: 'ONE no longer uses this account.',
    link: '/wallet',
  }),
  'consent.approved': () => ({
    category: 'SECURITY',
    title: 'Data sharing is on',
    body: 'You approved a consent. You can revoke it at any time in Settings.',
    link: '/settings',
  }),
  'consent.revoked': () => ({
    category: 'SECURITY',
    title: 'Data sharing is off',
    body: 'Your consent was revoked, so ONE will not fetch any more bank data.',
    link: '/settings',
  }),
  'signal.raised': ({ payload }) => ({
    category: 'FINANCE',
    title: payload.title,
    body: payload.detail,
    priority: SIGNAL_PRIORITY[payload.severity] ?? 'LOW',
    link: '/dashboard',
    key: `signal:${payload.dedupeKey}`,
  }),
  'payment.needs-review': ({ payload }) => ({
    category: 'FINANCE',
    title: 'Add the rupee amount',
    body: `${payload.title} was ${payload.currency} ${payload.amount}. Your bank will show what it cost in rupees.`,
    link: '/activity',
  }),
  'goal.completed': ({ payload }) => ({
    category: 'GOALS',
    title: `You reached ${payload.title}`,
    body: `${inr(payload.target)} saved. Well done.`,
    link: '/goals',
  }),
  'trip.funded': ({ payload }) =>
    payload.isFunded
      ? {
          category: 'TRIPS',
          title: `${payload.destination} is fully funded`,
          body: 'You have saved the whole budget for this trip.',
          link: '/trips',
        }
      : [],
  'post.replied': (e) =>
    e.payload.postAuthorId === e.userId
      ? []
      : {
          userId: e.payload.postAuthorId,
          category: 'COMMUNITY',
          title: `${e.payload.replier} replied to you`,
          body: `In "${e.payload.title}".`,
          link: '/community',
        },
  'lending.backed': ({ payload }) => ({
    userId: payload.borrowerId,
    category: 'LENDING',
    title: `${inr(payload.amount)} towards your request`,
    body: `A member backed "${payload.reason}".`,
    link: '/community',
  }),
  'lending.agreement-ready': ({ payload }) => ({
    category: 'LENDING',
    title: 'Your agreement is ready',
    body: `"${payload.reason}" is fully funded. Review and accept the terms to start it.`,
    priority: 'HIGH',
    link: '/community',
  }),
  'lending.activated': (e) => [
    {
      category: 'LENDING',
      title: 'Your community loan is active',
      body: `${inr(e.payload.amount)} for "${e.payload.reason}" (sandbox, no real money).`,
      link: '/community',
    },
    ...toLenders(e, {
      category: 'LENDING',
      title: 'A loan you backed has started',
      body: `"${e.payload.reason}" is now active.`,
      link: '/community',
    }),
  ],
  'lending.repaid': (e) =>
    toLenders(e, {
      category: 'LENDING',
      title: 'A repayment came in',
      body: `Installment ${e.payload.number} of "${e.payload.reason}" was paid.`,
      link: '/community',
    }),
  'lending.completed': (e) => [
    { category: 'LENDING', title: 'Loan fully repaid', body: `"${e.payload.reason}" is complete.`, link: '/community' },
    ...toLenders(e, {
      category: 'LENDING',
      title: 'A loan you backed is complete',
      body: `"${e.payload.reason}" was fully repaid.`,
      link: '/community',
    }),
  ],
  'lending.overdue': ({ payload }) => ({
    category: 'LENDING',
    title: 'A repayment is overdue',
    body: `Installment ${payload.number} of "${payload.reason}" is late.`,
    priority: 'HIGH',
    link: '/community',
  }),
  'lending.defaulted': (e) => [
    {
      category: 'LENDING',
      title: 'Your community loan is in default',
      body: `"${e.payload.reason}" went unpaid past the limit. Repaying it still helps your reputation.`,
      priority: 'CRITICAL',
      link: '/community',
    },
    ...toLenders(e, {
      category: 'LENDING',
      title: 'A loan you backed is in default',
      body: `"${e.payload.reason}" went unpaid past the limit.`,
      priority: 'HIGH',
      link: '/community',
    }),
  ],
  'lending.cancelled': (e) =>
    toLenders(e, {
      category: 'LENDING',
      title: 'A request you backed was withdrawn',
      body: `"${e.payload.reason}" was cancelled. Your pledge is released.`,
      link: '/community',
    }),
  'lending.disputed': ({ payload }) =>
    (payload.partyIds as string[]).map((userId) => ({
      userId,
      category: 'LENDING' as const,
      title: 'A loan is under review',
      body: `A dispute was raised on "${payload.reason}". Repayments are paused.`,
      priority: 'HIGH' as const,
      link: '/community',
    })),
  'security.sessions-revoked': () => ({
    category: 'SECURITY',
    title: 'Signed out everywhere',
    body: 'All your sessions were ended.',
    priority: 'HIGH',
  }),
};

export function registerNotificationHandlers() {
  EventBus.on('notifications.create', Object.keys(MESSAGES) as EventType[], async (event) => {
    for (const draft of [MESSAGES[event.type]!(event)].flat()) {
      const { key, userId = event.userId, ...message } = draft;
      if (userId) await NotificationService.notify({ ...message, userId, dedupeKey: key ?? `event:${event.id}` });
    }
  });
}
