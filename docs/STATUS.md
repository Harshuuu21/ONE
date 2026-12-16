# Status

Checked on 16 December 2026.

- **Working**: used in a browser against the real backend, or covered by the automated tests.
- **Sandbox**: works with simulated data and says so on screen. No outside provider is connected.
- **Not built**: planned, with nothing behind it yet.

| Area | Status | Notes |
| --- | --- | --- |
| Mobile sign-in and sessions | Sandbox | The code is shown on screen. No SMS is sent |
| Passkeys | Not tested | Built on both sides, but needs a real device on `localhost:3000` |
| Setup | Working | Skipped steps can be finished in Settings |
| Identity check | Sandbox | Checks the format and stores a masked value. The API is tested; the form was not submitted in the browser |
| Bank linking, consent, sync | Sandbox | Four invented banks. Setu and OneMoney are listed as unavailable |
| Transactions and categories | Working | |
| Spending, calendar, reports, journey | Working | |
| Financial picture, signals, planning | Working | Weights are provisional |
| Recommendations | Working | Shown on the briefing |
| Goals and forecast | Working | |
| Trips | Working | Estimates come from a fixed list of destinations, not live prices |
| Community feed, groups, circles, leaderboard | Working | |
| Reputation | Working | Nothing awards moderation points yet |
| Lending | Sandbox | Full cycle works with no real money |
| Loan disputes | API only | No button on screen yet |
| AutoPay | Sandbox | No bank mandate is created |
| Assistant | Working | Recognises set topics and answers from the engines. No language model is connected |
| Search, notifications, preferences | Working | Notifications appear inside ONE. No push, SMS or email |
| Event bus, replay, audit, feature flags, policies | Working | Admin API only, with no admin screen |
| Docker Compose | Not tested | Docker was not available on the test machine |
| Real SMS, KYC, Account Aggregator and payments | Not built | Each needs a provider contract and credentials |
| Real-money lending | Not built | Needs legal and compliance review first |

## Differences from the original specification

- The specification names Firebase. This repository already used Express, Prisma and PostgreSQL, and `AGENTS.md` requires them, so the same design was built there. Security rules became checks in the API.
- Events are stored in PostgreSQL rather than in a separate message queue.
