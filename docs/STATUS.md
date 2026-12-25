# Status

Checked on 25 December 2026.

- **Working**: used in a browser against the real backend, or covered by the automated tests.
- **Sandbox**: works with simulated data and says so on screen. No outside provider is connected.
- **Not built**: planned, with nothing behind it yet.

| Area | Status | Notes |
| --- | --- | --- |
| Mobile sign-in and sessions | Sandbox | No SMS is sent. In practice mode every number uses one fixed code. On a public server each invited number has its own |
| Passkeys | Not tested | Built on both sides, but needs a real device |
| Android app | Working | Tested on an Android 14 emulator and on one real phone with Android 17 |
| Setup | Working | Name, age and terms; then tracking on Android |
| Identity check | Hidden | Only used by lending, which is off |
| Bank linking, consent, sync | Sandbox | Four invented banks. Setu and OneMoney are listed as unavailable |
| Payments from bank messages | Working on emulator | UPI, cards, NEFT, RTGS, IMPS, cheques, ATM, AutoPay and more, tested with messages written to match bank wording. A made-up message can be tried inside the app in practice mode. Not yet seen a real message arrive |
| Payments from app notifications | Partly tested | Tested through the Messages app. PhonePe, Google Pay and the others need a real phone |
| Receipt scanning, cash widget, cash wallet | Working on emulator | Read on the phone. The photo is not uploaded |
| Transactions and categories | Working | |
| Home, activity, reports, calendar | Working | |
| Financial picture, signals, planning | Working | Weights are provisional |
| Recommendations | Working | Shown on the briefing |
| Goals and forecast | Working | |
| Trips | Working | Estimates come from a fixed list of destinations, not live prices |
| Circles, feed, rules, reporting, blocking | Working | Reports are handled in the admin view. Phone numbers, UPI IDs, emails and links are refused in posts |
| Reputation | Working | A report that a moderator upholds earns points |
| Lending | On hold | Switched off with the `lending` feature flag. The sandbox cycle still passes its tests |
| Loan disputes | API only | No button on screen yet |
| AutoPay | Sandbox | No bank mandate is created |
| Assistant | Working | Recognises set topics and answers from the engines. No language model is connected |
| Search, notifications, preferences | Working | Notifications appear inside ONE. No push, SMS or email |
| Event bus, replay, audit, feature flags, policies | Working | Admin API only, with no admin screen |
| Server on this laptop | Working | Restarts itself after a crash, backs up daily, restore tested. Phones on the same Wi-Fi can use it in practice mode. Other places need a tunnel. See [LAPTOP_SERVER.md](LAPTOP_SERVER.md) |
| Hosting on Render and Neon | Rehearsed | Run in production mode on this computer with a new database. Not deployed yet. See [HOSTING.md](HOSTING.md) |
| Docker Compose | Not tested | Docker was not available on the test machine |
| Real SMS, KYC, Account Aggregator and payments | Not built | Each needs a provider contract and credentials |
| Real-money lending | Not built | Needs legal and compliance review first |

## What automatic tracking can miss

- Payments that raise no message and no notification on this phone, such as those made on another phone.
- From 1 January 2027 banks may stop sending messages for payments up to ₹500. ONE then depends on the payment app's notification.
- iPhones do not let any app read messages or notifications. An iPhone version would need a licensed Account Aggregator.
- Wordings the reader has not met. Add the message to `AlertParserTest.java` with made-up figures, then fix the rule.

## Before publishing

- Google Play must approve reading messages. It needs a declaration form and a short video.
- The terms and privacy pages are drafts and need a lawyer's review.
- A server with https, an SMS provider, and a signing key for the app ([how to make one](HOSTING.md#signing-the-app)).
- A support email in `NEXT_PUBLIC_SUPPORT_EMAIL`. Google Play also asks for the address of `/delete-account`.

## Differences from the original specification

- The specification names Firebase. This repository already used Express, Prisma and PostgreSQL, and `AGENTS.md` requires them, so the same design was built there. Security rules became checks in the API.
- Events are stored in PostgreSQL rather than in a separate message queue.
