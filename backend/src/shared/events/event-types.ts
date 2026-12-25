/** Every event in the system. Add new types here so publishers and handlers stay in step. */
export const EVENT_TYPES = [
  'user.registered',
  'user.onboarded',
  'demo-data.initialized',
  'bank.linked',
  'bank.delinked',
  'consent.approved',
  'consent.revoked',
  'phones.changed',
  'transaction.created',
  'transaction.updated',
  'transaction.deleted',
  'transactions.imported',
  'payment.needs-review',
  'intelligence.updated',
  'signal.raised',
  'goal.created',
  'goal.updated',
  'goal.contributed',
  'goal.completed',
  'goal.deleted',
  'trip.created',
  'trip.updated',
  'trip.funded',
  'trip.deleted',
  'post.created',
  'post.replied',
  'post.helpful',
  'circle.created',
  'circle.joined',
  'report.upheld',
  'lending.matching',
  'lending.backed',
  'lending.agreement-ready',
  'lending.activated',
  'lending.repaid',
  'lending.completed',
  'lending.overdue',
  'lending.defaulted',
  'lending.cancelled',
  'lending.disputed',
  'security.sessions-revoked',
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export interface DomainEventInput {
  type: EventType;
  userId?: string | null;
  aggregateId?: string | null;
  payload?: Record<string, unknown>;
}

export interface DeliveredEvent {
  id: string;
  type: EventType;
  userId: string | null;
  aggregateId: string | null;
  payload: Record<string, any>;
  createdAt: Date;
}
