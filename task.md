# Tasks

See [docs/STATUS.md](docs/STATUS.md) for what works today.

## Done

- [x] PostgreSQL schema with migrations, and a private development database
- [x] Sessions in httpOnly cookies, device list, sign out everywhere, account deletion
- [x] Bank linking, consent lifecycle and sync in the sandbox
- [x] Financial picture, health score, signals, planning and recommendations
- [x] Goals, trips, community, reputation and sandbox lending
- [x] Event bus with retries, dead letter queue and replay
- [x] Feature flags, versioned policies, audit trail, correlation ids, health checks
- [x] Notifications, search and the assistant
- [x] Every screen reads from the backend. Mock data removed
- [x] Backend tests and production builds
- [x] Android app with automatic tracking, receipt scanning and a cash widget
- [x] Circles as interest communities, with rules, reporting and blocking
- [x] Shorter sign-up, new navigation and main screens
- [x] A live server on the laptop, with restarts, backups and restore

## Next

- [ ] Give the laptop server a public address ([steps](docs/LAPTOP_SERVER.md)), or host it ([steps](docs/HOSTING.md))
- [ ] Make a signing key for the app
- [ ] Try the Android app on real phones, with real bank messages and payment apps
- [ ] Try passkeys on a real device
- [ ] Try Docker Compose
- [ ] Add an admin screen for flags, policies and failed events
- [ ] Add an ESLint configuration (`npm run lint` has nothing to run with)
- [ ] Calibrate the provisional weights against real outcomes

## Needs an outside provider

- [ ] Google Play approval for reading messages
- [ ] A lawyer's review of the terms and privacy pages
- [ ] A Mac and an Apple account for an iPhone version
- [ ] SMS for sign-in codes
- [ ] A licensed Account Aggregator
- [ ] KYC for PAN and Aadhaar
- [ ] UPI AutoPay or eMandate
- [ ] A language model to phrase the assistant's answers
- [ ] Legal and compliance review before any real-money lending
