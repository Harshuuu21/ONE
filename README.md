# ONE – Your Financial AI Assistant

Shows what you can safely spend today. Tracks almost all your spending by itself on Android, and takes seconds for cash. For India.

---

## 🌟 Overview

**ONE** is an Android app and a website that share the same screens and server. On Android it reads payment alerts from banks and payment apps on the phone itself and sends only the figures. It also plans goals and trips, answers questions about your money, and has circles: communities for people with the same money interests.

Built with **Next.js 16**, **Capacitor 7** for Android, and an **Express + TypeScript + Prisma + PostgreSQL** backend.

---

## 🏗️ Project Architecture

```
ONE/
├── frontend/                     # Next.js 16 App Router (Feature-Based Architecture)
│   ├── src/
│   │   ├── app/                  # Pure routing & layout layer
│   │   │   ├── (authenticated)/  # Protected routes (/dashboard, /wallet, /community, etc.)
│   │   │   ├── (public)/         # Public routes (/, /login, /terms, /privacy)
│   │   │   └── (setup)/          # Short sign-up (/setup)
│   │   ├── features/             # Feature-driven modular encapsulation
│   │   │   ├── authentication/   # Phone OTP, WebAuthn Passkeys, session handling
│   │   │   ├── account-aggregator/ # AA provider selection, gateway simulation
│   │   │   ├── bank-accounts/    # Multi-bank discovery, linking, portfolio balance
│   │   │   ├── consent/          # ReBIT consent modal, details, audit trail
│   │   │   ├── dashboard/        # Home, reports and calendar
│   │   │   ├── activity/         # Every payment, with search and filters
│   │   │   ├── tracking/         # Automatic tracking and phone permissions
│   │   │   ├── cash/             # Cash wallet and receipt scanning
│   │   │   ├── wallet/           # Accounts and balances
│   │   │   ├── community/        # Circles, feed and safety
│   │   │   ├── goals/            # Savings milestones & deadlines
│   │   │   ├── trips/            # Travel expense planning
│   │   │   ├── spending/         # Categories
│   │   │   ├── settings/         # Profile, connected banks, consent controls
│   │   │   └── chat/             # Context-aware AI financial assistant
│   │   ├── components/           # Cross-cutting UI primitives & layouts
│   │   ├── contexts/             # Global React providers (AuthProvider)
│   │   ├── hooks/                # Application-wide reusable hooks
│   │   ├── lib/native/           # What the screens can ask the Android app to do
│   │   ├── proxy.web.ts          # Website only: sends signed-out visitors to the login page
│   │   └── services/             # The API client every feature uses
│   ├── android/                  # Android app: alert reader, widget, receipt reader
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

Open [http://localhost:3000](http://localhost:3000) and choose **Try it with sample data**, or enter a mobile number and use the code shown on screen.

### 3. Android app

You need Android Studio. Keep the backend running, then:

```bash
cd frontend
npm run build:mobile      # builds the screens and copies them into the Android project
npx cap open android      # opens Android Studio; press Run
adb reverse tcp:5000 tcp:5000   # lets the phone or emulator reach the backend on this computer
```

To try tracking on an emulator, send it a bank message:

```bash
adb emu sms send VM-HDFCBK "Rs.250.00 debited from a/c XX4091 on 24-12-26 to VPA shop@upi (UPI Ref No 634512345678)."
```

To run a real server from your laptop, follow [docs/LAPTOP_SERVER.md](docs/LAPTOP_SERVER.md). For one on the internet, follow [docs/HOSTING.md](docs/HOSTING.md).

### Docker Compose

Create a `.env` next to `docker-compose.yml` with `JWT_SECRET` and `JWT_REFRESH_SECRET` (two different long random values), then run `docker compose up --build`.

---

## 🧪 Checks

```bash
cd backend && npm run typecheck && npm test && npm run build
cd frontend && npm run typecheck && npm run build
cd frontend/android && ./gradlew testDebugUnitTest
```

The tests use their own database (`one_db_test`) in the same private cluster.

---

## 📚 Documentation

- [Status: what works, what is simulated, what is missing](docs/STATUS.md)
- [Running it from your laptop](docs/LAPTOP_SERVER.md)
- [Putting the server online](docs/HOSTING.md)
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
