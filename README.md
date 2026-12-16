# ONE – Your Financial AI Assistant

An intelligent, privacy-first financial copilot, multi-bank aggregator, and community lending platform designed for modern personal finances.

---

## 🌟 Overview

**ONE** combines automated financial tracking, AI conversational intelligence, multi-bank synchronization, and peer-to-peer community lending into a cohesive operating system. Built with a decoupled full-stack architecture featuring a **Next.js 16** frontend and an **Express + TypeScript + Prisma + PostgreSQL** backend.

---

## 🏗️ Project Architecture

```
ONE/
├── frontend/                     # Next.js 16 App Router (Feature-Based Architecture)
│   ├── src/
│   │   ├── app/                  # Pure routing & layout layer
│   │   │   ├── (authenticated)/  # Protected routes (/dashboard, /wallet, /community, etc.)
│   │   │   ├── (public)/         # Public routes (/, /login, /otp, /aa-gateway)
│   │   │   └── (setup)/          # Step-by-step onboarding wizard (/setup)
│   │   ├── features/             # Feature-driven modular encapsulation
│   │   │   ├── authentication/   # Phone OTP, WebAuthn Passkeys, session handling
│   │   │   ├── account-aggregator/ # AA provider selection, gateway simulation
│   │   │   ├── bank-accounts/    # Multi-bank discovery, linking, portfolio balance
│   │   │   ├── consent/          # ReBIT consent modal, details, audit trail
│   │   │   ├── dashboard/        # Ambient briefing, financial metrics
│   │   │   ├── wallet/           # Combined net worth, bank portfolio
│   │   │   ├── community/        # Peer lending, reputation tracking
│   │   │   ├── goals/            # Savings milestones & deadlines
│   │   │   ├── trips/            # Travel expense planning
│   │   │   ├── savings/          # Categorized transactions, AI insights
│   │   │   ├── settings/         # Profile, connected banks, consent controls
│   │   │   └── chat/             # Context-aware AI financial assistant
│   │   ├── components/           # Cross-cutting UI primitives & layouts
│   │   ├── contexts/             # Global React providers (AuthProvider)
│   │   ├── hooks/                # Application-wide reusable hooks
│   │   ├── proxy.ts              # Sends signed-out visitors to the login page
│   │   └── services/             # The API client every feature uses
│   ├── .env.example
│   └── package.json
│
├── backend/                      # Node.js + Express + Prisma ORM + PostgreSQL
│   ├── src/
│   │   ├── modules/              # One folder per domain (see AGENTS.md)
│   │   ├── events/               # Event handler registration and hourly jobs
│   │   ├── middleware/           # Auth, rate limits, idempotency, correlation ids, errors
│   │   ├── config/               # Environment & database clients
│   │   ├── shared/               # Event bus, errors, money and date helpers
│   │   ├── tests/                # API and engine tests
│   │   └── server.ts             # Server entrypoint & graceful shutdown
│   ├── prisma/                   # Prisma schema & database migrations
│   ├── .env.example
│   └── package.json
│
├── docker-compose.yml            # Multi-container orchestration (PostgreSQL 16, App)
├── docs/                         # Status, API, algorithms and events
├── task.md                       # What is done and what is next
├── AGENTS.md                     # Permanent architectural rules & development manual
└── README.md
```

---

## 🔐 Authentication & Security Architecture

1. **Mobile Number OTP Verification**:
   - 10-digit Indian numbers, with rate limits, limited attempts and expiry.
   - No SMS provider is connected. In sandbox mode the code is shown on screen.
2. **FIDO2 / WebAuthn Passkeys**:
   - Biometric sign-in (Face ID, Touch ID, Windows Hello) via `@simplewebauthn`.
   - Returning users authenticate in 1-click without repeated OTPs.
3. **Session & Cookie Security**:
   - Rotating refresh tokens in `HttpOnly`, `SameSite=Lax`, `Secure` cookies.
   - Next.js `proxy.ts` sends signed-out visitors to login. The API checks every request itself.
   - Zero exposure of internal stack traces or secrets in production error responses.

---

## 🏛️ Account Aggregator (AA) & Multi-Bank Integration

- **Sandbox only today**: four invented banks let you try linking and consent. No real bank is contacted.
- **Provider adapter interface** (`AAProvider`): a licensed Account Aggregator can be added without changing the rest. Setu and OneMoney are listed as unavailable until they are connected.
- Only masked account numbers are stored. ONE never asks for netbanking passwords or PINs.
- **ReBIT Consent Management**:
  - Independent lifecycle states: `PENDING`, `APPROVED`, `REJECTED`, `EXPIRED`, `REVOKED`.
  - Immutable audit trail of every consent event (`ConsentEvent`).
  - Distinguishes between **removing an account from display** (delinking) versus **revoking regulatory AA consent**.

---

## 🚀 Quick Start Guide

You need Node.js 20+ and PostgreSQL 16 installed.

### 1. Backend

```bash
cd backend
cp .env.example .env
npm install
npm run db:start          # private database on port 5433
npm run prisma:deploy     # create the tables
npm run dev               # http://localhost:5000
```

`db:start` keeps its data in `backend/.pgdata` and does not touch any PostgreSQL you already run. Stop it with `npm run db:stop`.

### 2. Frontend

In a second terminal:

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev               # http://localhost:3000
```

Open [http://localhost:3000](http://localhost:3000) and choose **Demo Sign In**, or enter a mobile number and use the code shown on screen.

### Docker Compose

Create a `.env` next to `docker-compose.yml` with `JWT_SECRET` and `JWT_REFRESH_SECRET` (two different long random values), then run `docker compose up --build`.

---

## 🧪 Checks

```bash
cd backend && npm run typecheck && npm test && npm run build
cd frontend && npx tsc --noEmit && npm run build
```

The tests use their own database (`one_db_test`) in the same private cluster.

---

## 📚 Documentation

- [Status: what works, what is simulated, what is missing](docs/STATUS.md)
- [API reference](docs/API.md)
- [Algorithms and policies](docs/ALGORITHMS.md)
- [Events](docs/EVENTS.md)

---

## 📜 Development Conventions

All future contributions must follow the architectural guidelines defined in [AGENTS.md](./AGENTS.md):
- Zero dead code policy.
- Feature logic strictly encapsulated inside `src/features/<feature>/`.
- Routing only inside `src/app/`.
- 100% clean TypeScript builds with 0 compile errors.
