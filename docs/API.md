# API reference

Base URL: `http://localhost:5000/api`. The website signs in with httpOnly cookies. The Android app sends a `Bearer` access token and passes its refresh token in the body. The member is always taken from the session, never from the request.

Success: `{ "success": true, "message": "...", "data": ... }`
Failure: `{ "success": false, "message": "...", "correlationId": "..." }`, with `errors` or `details` when useful.

Send `X-Correlation-ID` to follow a request through the logs, events and audit trail. Routes marked **K** accept an `Idempotency-Key` header, so a retry does not repeat the action.

## Identity

| Route | Purpose |
| --- | --- |
| `POST /auth/identify`, `/auth/otp/request`, `/auth/otp/verify` | Mobile sign-in |
| `POST /auth/refresh`, `/auth/logout`, `/auth/logout-all` | Session lifecycle. `logout-all` also stops tracking on every phone |
| `GET /auth/sessions` | Signed-in devices |
| `/auth/passkey` | Register, sign in with, list and remove passkeys |
| `GET, PATCH, DELETE /users/profile` | Profile, nickname and accepting the terms. Delete needs `{ "confirm": "DELETE" }` |
| `GET /settings/setup-status`, `POST /settings/setup-status/complete` | What setup has really been finished |
| `GET, PATCH /settings/preferences` | Notifications, privacy and permissions |
| `GET, POST /settings/identity` | Sandbox identity check. Only a masked value is stored |
| `GET, POST /settings/autopay`, `POST /settings/autopay/:id/confirm`, `DELETE /settings/autopay/:id` | Sandbox repayment mandate |
| `GET /settings/activity` | The member's own audit trail |

## Banks and consent

| Route | Purpose |
| --- | --- |
| `GET /aa/providers`, `/aa/connections`, `/aa/connections/:id/status` | Account Aggregators and link sessions |
| `POST /aa/connections/initiate`, `/aa/connections/:id/cancel` | Start or stop linking |
| `GET /banks/linked`, `POST /banks/discover`, `/banks/accounts/link`, `/banks/sync`, `DELETE /banks/accounts/:id` | Linked accounts. Sync needs an approved consent |
| `GET /consents`, `GET /consents/:id`, `POST /consents/request`, `POST /consents/:id/approve`, `/reject`, `/revoke` | Consent lifecycle |
| `GET /accounts` | Balances |

## Money

| Route | Purpose |
| --- | --- |
| `GET /transactions`, `POST /transactions` **K**, `PATCH, DELETE /transactions/:id`, `GET /transactions/analytics` | Transactions |
| `GET /spending/distribution?period=`, `/spending/summary`, `/spending/transactions`, `/spending/categories`, `/spending/merchant/:id` | Spending views |
| `PATCH /spending/transactions/:id/category`, `GET, POST /spending/merchant-mappings`, `DELETE /spending/merchant-mappings/:id` | Category corrections |
| `GET /categorization/categories`, `POST /categorization/classify`, `/batch-classify`, `/override` | Categorisation |
| `GET /demo-data/status`, `/demo-data/summary`, `POST /demo-data/initialize`, `/demo-data/reset`, `DELETE /demo-data` | Labelled sample data (sandbox) |

## Automatic tracking and cash

| Route | Purpose |
| --- | --- |
| `POST /capture/devices`, `DELETE /capture/devices/:id` | Connect or remove a phone, by its id or install id. Connecting returns a `cap_` token that can only send payments |
| `POST /capture/payments` | Up to 50 payments a phone found. Needs the `cap_` token. Sending the same `eventId` again changes nothing |
| `GET /capture/status` | Connected phones, last alert, and foreign payments that still need a rupee amount |
| `GET /cash`, `POST /cash/count` | Cash in hand, and correcting it after counting |

Only figures are accepted: amount, time, method, shop, reference and the last digits of the account. The text of a message is never sent.

## Engines

| Route | Purpose |
| --- | --- |
| `GET /intelligence`, `/intelligence/snapshots`, `/intelligence/signals`, `POST /intelligence/refresh` | Financial picture, health score and signals |
| `GET /planning`, `/planning/budget`, `/planning/emergency-fund` | Budget, safe to spend and safety buffer |
| `POST /planning/can-afford-trip`, `/can-create-goal`, `/can-lend-money` | Decision support |
| `GET /recommendations`, `PATCH /recommendations/:id` | Suggestions, accepted or dismissed |
| `GET /reputation` | Score, dimensions, achievements and history |
| `GET, PUT /financial-identity/profile`, `POST /financial-identity/complete`, `GET /financial-identity/recommendations` | Financial profile |

## Products

| Route | Purpose |
| --- | --- |
| `GET /dashboard/briefing`, `/calendar`, `/reports`, `/journey` | Home screens |
| `GET /goals`, `POST /goals` **K**, `GET, PATCH, DELETE /goals/:id`, `POST /goals/:id/contribute` **K**, `POST /goals/regenerate` | Goals |
| `GET /trips`, `/trips/suggestions`, `POST /trips` **K**, `PATCH, DELETE /trips/:id`, `POST /trips/:id/fund` **K**, `/trips/:id/expenses` **K** | Trips |
| `GET /community/overview`, `/community/leaderboard` | Community home |
| `/community/posts`, `/community/circles`, `DELETE /community/replies/:id` | Posts and replies; circles with their threads |
| `POST /community/rules/accept`, `/community/reports`, `GET /community/blocks`, `POST, DELETE /community/blocks/:userId` | Rules, reporting and blocking |
| `GET /lending`, `/lending/summary`, `/lending/limit`, `/lending/:id`, `POST /lending` **K**, `POST /lending/:id/contribute` **K** | Sandbox lending |
| `POST /lending/:id/accept`, `/repay`, `/dispute`, `DELETE /lending/:id` | Loan lifecycle. `repay` takes `idempotencyKey` in the body |
| `GET, POST, DELETE /assistant/messages` | Assistant |
| `GET /search?q=` | The member's own records |
| `GET /notifications`, `POST /notifications/read-all`, `/notifications/:id/read` | Notifications |

## Administration

These need the `ADMIN` role: `npm run admin:grant -- <mobile number>`.

| Route | Purpose |
| --- | --- |
| `GET /feature-flags`, `PUT /feature-flags/:key` | Switch features on or off |
| `GET /policies`, `/policies/:key`, `POST /policies/:key` | Policy history and new versions |
| `POST /lending/:id/resolve` | Settle a dispute |
| `GET /community/reports`, `POST /community/reports/:id/resolve` | Reported posts and replies |
| `GET /admin/events`, `/admin/events/summary`, `POST /admin/events/deliveries/:id/replay` | Events and the dead letter queue |
| `GET /admin/audit` | Audit trail |

Health checks sit outside `/api`: `GET /health/live` (process) and `GET /health/ready` (database and event bus, 503 when either is down).
