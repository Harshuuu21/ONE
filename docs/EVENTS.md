# Events

Code: `backend/src/shared/events/`.

A change and its event are saved in the same database transaction, so an event exists only if the change happened. Deliveries run after that, at least once, and every handler ignores repeats. A delivery that fails three times is parked as `DEAD` (the dead letter queue) until an administrator replays it. Each event carries the correlation id of the request that caused it.

## Handlers

| Handler | What it does | Listens to |
| --- | --- | --- |
| `bank.sync` | Brings in transactions | `consent.approved` |
| `intelligence.refresh` | Recalculates the picture and signals | Demo data, bank, transaction, goal contribution, trip funding and lending money events |
| `recommendations.refresh` | Updates suggestions | `intelligence.updated`, `user.onboarded`, `goal.created`, `goal.updated`, `goal.completed`, `phones.changed` |
| `reputation.award` | Adds or removes points | Posts, circles, lending and `goal.completed` |
| `notifications.create` | Writes notifications, following the member's preferences | The events marked **N** |
| `demo-peers.lending` | Demo members back sandbox requests | `lending.matching`, `lending.agreement-ready` |

## Catalogue

| Area | Events |
| --- | --- |
| Members | `user.registered` **N**, `user.onboarded`, `security.sessions-revoked` **N** |
| Banks | `bank.linked` **N**, `bank.delinked` **N**, `consent.approved` **N**, `consent.revoked` **N** |
| Money | `transaction.created`, `transaction.updated`, `transaction.deleted`, `transactions.imported`, `payment.needs-review` **N**, `demo-data.initialized` |
| Engines | `intelligence.updated`, `signal.raised` **N** |
| Goals | `goal.created`, `goal.updated`, `goal.contributed`, `goal.completed` **N**, `goal.deleted` |
| Trips | `trip.created`, `trip.updated`, `trip.funded` **N**, `trip.deleted` |
| Community | `post.created`, `post.replied` **N**, `post.helpful`, `circle.created`, `circle.joined`, `report.upheld` |
| Lending | `lending.matching`, `lending.backed` **N**, `lending.agreement-ready` **N**, `lending.activated` **N**, `lending.repaid` **N**, `lending.overdue` **N**, `lending.completed` **N**, `lending.defaulted` **N**, `lending.disputed` **N**, `lending.cancelled` **N** |

## Scheduled jobs

Every hour: mark overdue and defaulted loans, and give each active member a snapshot for the day. Both are safe to run twice.
