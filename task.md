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

## Next

- [ ] Try passkeys on a real device
- [ ] Try Docker Compose
- [ ] Add a button for loan disputes
- [ ] Add an admin screen for flags, policies and failed events
- [ ] Add an ESLint configuration (`npm run lint` has nothing to run with)
- [ ] Calibrate the provisional weights against real outcomes

## Needs an outside provider

- [ ] SMS for sign-in codes
- [ ] A licensed Account Aggregator
- [ ] KYC for PAN and Aadhaar
- [ ] UPI AutoPay or eMandate
- [ ] A language model to phrase the assistant's answers
- [ ] Legal and compliance review before any real-money lending
